"""Runs one node of one run. Used by the Lambda runtime and the Fargate worker alike.

It loads the run from DynamoDB, gathers the node's inputs from the outputs of the
nodes wired into it, loads the node package (name + version) from S3, calls run(),
and records the result. Retrying is decided by the engine, from what is recorded here.
"""
import importlib.util
import inspect
import io
import json
import os
import shutil
import sys
import time
import traceback
import zipfile
from decimal import Decimal

import boto3

from .base import BaseNode
from .context import AwsContext

TABLE = os.environ.get("TABLE_NAME", "")
BUCKET = os.environ.get("MEDIA_BUCKET", "")
CODE_BUCKET = os.environ.get("ARTIFACT_BUCKET", "")
_ddb = boto3.resource("dynamodb")
_s3 = boto3.client("s3")


def to_plain(o):
    if isinstance(o, Decimal):
        return int(o) if o == int(o) else float(o)
    if isinstance(o, list):
        return [to_plain(x) for x in o]
    if isinstance(o, dict):
        return {k: to_plain(v) for k, v in o.items()}
    return o


def to_ddb(o):
    return json.loads(json.dumps(o), parse_float=Decimal)


def load_node_class(name, version, root="/tmp/ytflow-nodes"):
    """Fetch nodes/<name>/<version>.zip once and import the BaseNode subclass in handler.py."""
    target = os.path.join(root, name, version)
    if not os.path.exists(os.path.join(target, "node.json")):
        data = _s3.get_object(Bucket=CODE_BUCKET, Key=f"nodes/{name}/{version}.zip")["Body"].read()
        shutil.rmtree(target, ignore_errors=True)
        os.makedirs(target, exist_ok=True)
        zipfile.ZipFile(io.BytesIO(data)).extractall(target)
    manifest = json.load(open(os.path.join(target, "node.json")))
    modname = f"ytflow_node_{name}_{version.replace('.', '_')}"
    if modname in sys.modules:
        mod = sys.modules[modname]
    else:
        spec = importlib.util.spec_from_file_location(modname, os.path.join(target, "handler.py"),
                                                      submodule_search_locations=[target])
        mod = importlib.util.module_from_spec(spec)
        sys.modules[modname] = mod
        sys.path.insert(0, target)
        spec.loader.exec_module(mod)
    classes = [c for _, c in inspect.getmembers(mod, inspect.isclass)
               if issubclass(c, BaseNode) and c is not BaseNode and c.__module__ == modname]
    if len(classes) != 1:
        raise RuntimeError(f"handler.py of {name} {version} must define exactly one BaseNode subclass")
    return classes[0], manifest


def gather_inputs(run, node_id, outputs_by_node, manifest):
    """Each edge copies one output port of an upstream node into one input port here."""
    types = {p["name"]: p["type"] for p in manifest.get("inputs", [])}
    inputs = {}
    for e in run["workflow"].get("edges", []):
        if e["target"] != node_id:
            continue
        src_out = outputs_by_node.get(e["source"], {})
        val = src_out.get(e.get("sourceHandle"))
        port = e.get("targetHandle")
        if val is None or port is None:
            continue
        if types.get(port) == "images" and port in inputs:
            inputs[port] = list(inputs[port]) + list(val if isinstance(val, list) else [val])
        else:
            inputs[port] = val
    return inputs


def execute(run_id, node_id, attempt):
    table = _ddb.Table(TABLE)
    run = to_plain(table.get_item(Key={"pk": f"RUN#{run_id}", "sk": "META"})["Item"])
    node = next(n for n in run["workflow"]["nodes"] if n["id"] == node_id)
    items = table.query(KeyConditionExpression="pk = :p AND begins_with(sk, :s)",
                        ExpressionAttributeValues={":p": f"RUN#{run_id}", ":s": "NODE#"})["Items"]
    outputs_by_node = {i["sk"][5:]: to_plain(i.get("outputs", {})) for i in items if i.get("status") == "succeeded"}

    ctx = AwsContext(run_id, node_id, BUCKET, f"/tmp/work/{run_id}/{node_id}")
    started = time.time()
    try:
        cls, manifest = load_node_class(node["type"], node["version"])
        inst = cls(ctx, manifest)
        inputs = inst.check_inputs(gather_inputs(run, node_id, outputs_by_node, manifest))
        config = inst.config_with_defaults(node.get("config", {}))
        ctx.log(f"{manifest['displayName']} {manifest['version']} started, attempt {attempt}")
        result = inst.run(inputs, config) or {}
        allowed = {p["name"] for p in manifest.get("outputs", [])}
        result = {k: v for k, v in result.items() if k in allowed}
        ctx.log(f"finished in {time.time() - started:.1f} s")
        table.update_item(
            Key={"pk": f"RUN#{run_id}", "sk": f"NODE#{node_id}"},
            UpdateExpression="SET #s = :s, outputs = :o, logs = :l, finishedAt = :f, seconds = :sec REMOVE #e",
            ExpressionAttributeNames={"#s": "status", "#e": "error"},
            ExpressionAttributeValues={":s": "succeeded", ":o": to_ddb(result), ":l": ctx.logs,
                                       ":f": int(time.time()), ":sec": to_ddb(round(time.time() - started, 1))})
        return {"status": "succeeded"}
    except Exception as exc:  # recorded for the engine's retry decision
        retryable = getattr(exc, "retryable", True)
        ctx.log("ERROR " + "".join(traceback.format_exception_only(type(exc), exc)).strip())
        print(traceback.format_exc(), flush=True)
        table.update_item(
            Key={"pk": f"RUN#{run_id}", "sk": f"NODE#{node_id}"},
            UpdateExpression="SET #s = :s, #e = :e, retryable = :r, logs = :l, finishedAt = :f",
            ExpressionAttributeNames={"#s": "status", "#e": "error"},
            ExpressionAttributeValues={":s": "attempt_failed", ":e": str(exc)[:1500], ":r": retryable,
                                       ":l": ctx.logs, ":f": int(time.time())})
        raise
    finally:
        shutil.rmtree(ctx.workdir, ignore_errors=True)
