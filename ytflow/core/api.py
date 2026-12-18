"""HTTP API for the web app. One Lambda behind API Gateway (HTTP API, Cognito JWT).

Routes
  GET    /nodes                      installed node packages (all versions)
  POST   /nodes                      upload a node package: {"zip": "<base64>"}
  GET    /workflows                  list
  POST   /workflows                  create   {name, nodes, edges}
  GET    /workflows/{id}             read
  PUT    /workflows/{id}             save (also sets or clears its daily schedule)
  DELETE /workflows/{id}             delete
  POST   /workflows/{id}/run         start a run
  GET    /runs                       recent runs
  GET    /runs/{id}                  one run with every node's status, attempts, outputs, logs
  POST   /runs/{id}/retry            run again from the failed node (finished nodes are kept)
  POST   /runs/{id}/stop             stop a running run
  GET    /keys                       names of saved keys (never the values)
  PUT    /keys/{name}                save a key {"value": "..."}
  DELETE /keys/{name}                delete a key
"""
import base64
import io
import json
import os
import re
import time
import traceback
import zipfile

import boto3
from botocore.config import Config
from boto3.dynamodb.conditions import Key

import store
from store import table, plain, ddbval
from ytflow_sdk import validate_manifest

MEDIA = os.environ["MEDIA_BUCKET"]
ARTIFACTS = os.environ["ARTIFACT_BUCKET"]
ENGINE_ARN = os.environ.get("ENGINE_ARN", "")
SCHED_ROLE = os.environ.get("SCHEDULER_ROLE_ARN", "")
KEY_PREFIX = "/ytflow/keys/"
s3 = boto3.client("s3", region_name=os.environ.get("AWS_REGION"),
                  config=Config(signature_version="s3v4", s3={"addressing_style": "virtual"}))
ssm = boto3.client("ssm")
sched = boto3.client("scheduler")


class HttpError(Exception):
    def __init__(self, code, msg):
        super().__init__(msg)
        self.code = code


def ok(body, code=200):
    return {"statusCode": code, "headers": {"content-type": "application/json"}, "body": json.dumps(body)}


def body_of(ev):
    raw = ev.get("body") or "{}"
    if ev.get("isBase64Encoded"):
        raw = base64.b64decode(raw).decode()
    try:
        return json.loads(raw)
    except ValueError:
        raise HttpError(400, "The request body isn't valid JSON")


# ---------- nodes ----------

def list_nodes():
    reg = store.registry()
    out = []
    for name, versions in sorted(reg.items()):
        vs = sorted(versions, key=store.vkey, reverse=True)
        out.append({"name": name, "latest": vs[0], "versions": {v: versions[v] for v in vs}})
    return out


def upload_node(b):
    try:
        data = base64.b64decode(b.get("zip", ""))
        z = zipfile.ZipFile(io.BytesIO(data))
    except Exception:
        raise HttpError(400, "Send the node package as a base64 zip")
    names = z.namelist()
    if "node.json" not in names or "handler.py" not in names:
        raise HttpError(400, "The zip needs node.json and handler.py at its top level")
    if any(n.startswith("/") or ".." in n for n in names):
        raise HttpError(400, "The zip has unsafe paths")
    try:
        m = validate_manifest(json.loads(z.read("node.json")))
    except Exception as e:
        raise HttpError(400, f"node.json: {e}")
    src = z.read("handler.py").decode("utf-8", "replace")
    if not re.search(r"class\s+\w+\s*\(\s*BaseNode\s*\)", src):
        raise HttpError(400, "handler.py must define a class that extends BaseNode")
    key = {"pk": f"REG#{m['name']}", "sk": f"V#{m['version']}"}
    if table.get_item(Key=key).get("Item"):
        raise HttpError(409, f"{m['name']} {m['version']} already exists. Versions can't be replaced; raise the version number.")
    s3.put_object(Bucket=ARTIFACTS, Key=f"nodes/{m['name']}/{m['version']}.zip", Body=data)
    table.put_item(Item=ddbval({**key, "name": m["name"], "version": m["version"], "manifest": m,
                                "builtin": False, "uploadedAt": int(time.time()),
                                "gsi1pk": "REG", "gsi1sk": f"{m['name']}#{m['version']}"}))
    return {"name": m["name"], "version": m["version"]}


# ---------- workflows ----------

def clean_wf(b, wf_id):
    nodes = b.get("nodes") or []
    edges = b.get("edges") or []
    return {"id": wf_id, "name": (b.get("name") or "Untitled workflow")[:120],
            "nodes": [{k: n.get(k) for k in ("id", "type", "version", "label", "config", "position") if k in n} for n in nodes],
            "edges": [{k: e.get(k) for k in ("id", "source", "sourceHandle", "target", "targetHandle")} for e in edges]}


def save_wf(wf):
    reg = store.registry()
    for n in wf["nodes"]:
        if n.get("type") not in reg or n.get("version") not in reg[n["type"]]:
            raise HttpError(400, f"{n.get('type')} {n.get('version')} isn't installed")
    try:
        store.topo_order(wf["nodes"], wf["edges"])
    except ValueError as e:
        raise HttpError(400, str(e))
    now = int(time.time())
    item = {"pk": f"WF#{wf['id']}", "sk": "META", **wf, "updatedAt": now,
            "gsi1pk": "WF", "gsi1sk": f"{now:012d}#{wf['id']}"}
    old = store.get_workflow(wf["id"])
    item["createdAt"] = (old or {}).get("createdAt", now)
    item["schedule"] = set_schedule(wf)
    table.put_item(Item=ddbval(item))
    return {k: v for k, v in item.items() if not k.startswith(("pk", "sk", "gsi"))}


def daily_trigger(wf):
    for n in wf["nodes"]:
        c = n.get("config") or {}
        if n.get("type") == "trigger" and c.get("mode") == "daily":
            return c
    return None


def set_schedule(wf):
    name = f"ytflow-{wf['id']}"
    trig = daily_trigger(wf)
    if not trig:
        try:
            sched.delete_schedule(Name=name)
        except sched.exceptions.ResourceNotFoundException:
            pass
        return None
    m = re.match(r"^(\d{1,2}):(\d{2})$", str(trig.get("time", "09:00")).strip())
    if not m or int(m.group(1)) > 23 or int(m.group(2)) > 59:
        raise HttpError(400, "The trigger's time must look like 09:00")
    tz = trig.get("timezone") or "Asia/Kolkata"
    args = dict(Name=name, ScheduleExpression=f"cron({int(m.group(2))} {int(m.group(1))} * * ? *)",
                ScheduleExpressionTimezone=tz, FlexibleTimeWindow={"Mode": "OFF"}, State="ENABLED",
                Target={"Arn": ENGINE_ARN, "RoleArn": SCHED_ROLE,
                        "Input": json.dumps({"action": "scheduled", "workflowId": wf["id"]}),
                        "RetryPolicy": {"MaximumRetryAttempts": 2}})
    try:
        sched.update_schedule(**args)
    except sched.exceptions.ResourceNotFoundException:
        sched.create_schedule(**args)
    return {"time": f"{int(m.group(1)):02d}:{m.group(2)}", "timezone": tz}


def list_wfs():
    items = store.query_all(IndexName="gsi1", KeyConditionExpression=Key("gsi1pk").eq("WF"), ScanIndexForward=False)
    return [{"id": i["id"], "name": i["name"], "updatedAt": i["updatedAt"], "nodes": len(i.get("nodes", [])),
             "schedule": i.get("schedule")} for i in items]


def delete_wf(wf_id):
    try:
        sched.delete_schedule(Name=f"ytflow-{wf_id}")
    except sched.exceptions.ResourceNotFoundException:
        pass
    table.delete_item(Key={"pk": f"WF#{wf_id}", "sk": "META"})
    return {"deleted": wf_id}


# ---------- runs ----------

def with_links(o):
    if isinstance(o, dict):
        o = {k: with_links(v) for k, v in o.items()}
        if isinstance(o.get("key"), str) and o["key"].startswith("runs/"):
            o["url"] = s3.generate_presigned_url("get_object", Params={"Bucket": MEDIA, "Key": o["key"]}, ExpiresIn=6 * 3600)
        return o
    if isinstance(o, list):
        return [with_links(x) for x in o]
    return o


def list_runs():
    r = table.query(IndexName="gsi1", KeyConditionExpression=Key("gsi1pk").eq("RUNS"), ScanIndexForward=False, Limit=50)
    return [{k: i.get(k) for k in ("id", "workflowId", "workflowName", "status", "trigger", "createdAt", "startedAt", "finishedAt", "error")}
            for i in plain(r["Items"])]


def get_run(run_id):
    items = store.query_all(KeyConditionExpression=Key("pk").eq(f"RUN#{run_id}"))
    meta = next((i for i in items if i["sk"] == "META"), None)
    if not meta:
        raise HttpError(404, "No such run")
    nodes = {i["sk"][5:]: with_links({k: v for k, v in i.items() if k not in ("pk", "sk")}) for i in items if i["sk"].startswith("NODE#")}
    meta = {k: v for k, v in meta.items() if k not in ("pk", "sk", "gsi1pk", "gsi1sk", "executionArn")}
    return {**meta, "nodes": nodes}


def retry_run(run_id):
    item = table.get_item(Key={"pk": f"RUN#{run_id}", "sk": "META"}).get("Item")
    if not item:
        raise HttpError(404, "No such run")
    if item["status"] not in ("failed", "stopped"):
        raise HttpError(409, "Only a failed or stopped run can be retried")
    store.start_execution(run_id, resume=True)
    table.update_item(Key={"pk": f"RUN#{run_id}", "sk": "META"}, UpdateExpression="SET #s = :s",
                      ExpressionAttributeNames={"#s": "status"}, ExpressionAttributeValues={":s": "queued"})
    return {"id": run_id, "status": "queued"}


def stop_run(run_id):
    item = plain(table.get_item(Key={"pk": f"RUN#{run_id}", "sk": "META"}).get("Item") or {})
    if not item:
        raise HttpError(404, "No such run")
    if item.get("executionArn") and item["status"] in ("queued", "running"):
        try:
            store.sfn.stop_execution(executionArn=item["executionArn"], cause="Stopped from the app")
        except Exception:
            pass
    table.update_item(Key={"pk": f"RUN#{run_id}", "sk": "META"}, UpdateExpression="SET #s = :s, finishedAt = :t",
                      ExpressionAttributeNames={"#s": "status"}, ExpressionAttributeValues={":s": "stopped", ":t": int(time.time())})
    return {"id": run_id, "status": "stopped"}


# ---------- keys ----------

def list_keys():
    names, token = [], None
    while True:
        kw = {"Path": KEY_PREFIX, "Recursive": False}
        if token:
            kw["NextToken"] = token
        r = ssm.get_parameters_by_path(**kw)
        names += [{"name": p["Name"][len(KEY_PREFIX):], "updatedAt": int(p["LastModifiedDate"].timestamp())} for p in r["Parameters"]]
        token = r.get("NextToken")
        if not token:
            return names


def key_name(name):
    if not re.match(r"^[A-Z][A-Z0-9_]{1,60}$", name):
        raise HttpError(400, "Key names use capital letters, numbers and _ (like TELEGRAM_BOT_TOKEN)")
    return KEY_PREFIX + name


def put_key(name, b):
    val = (b.get("value") or "").strip()
    if not val:
        raise HttpError(400, "The key is empty")
    ssm.put_parameter(Name=key_name(name), Value=val, Type="SecureString", Overwrite=True, Tier="Standard")
    return {"name": name}


def delete_key(name):
    try:
        ssm.delete_parameter(Name=key_name(name))
    except ssm.exceptions.ParameterNotFound:
        pass
    return {"deleted": name}


# ---------- router ----------

def route(method, path, ev):
    parts = [p for p in path.split("/") if p]
    if parts[:1] == ["nodes"] and len(parts) == 1:
        if method == "GET":
            return list_nodes()
        if method == "POST":
            return upload_node(body_of(ev))
    if parts[:1] == ["workflows"]:
        if len(parts) == 1:
            if method == "GET":
                return list_wfs()
            if method == "POST":
                return save_wf(clean_wf(body_of(ev), store.new_id()))
        if len(parts) >= 2:
            wf_id = parts[1]
            if len(parts) == 3 and parts[2] == "run" and method == "POST":
                wf = store.get_workflow(wf_id)
                if not wf:
                    raise HttpError(404, "No such workflow")
                try:
                    return {"runId": store.create_run(wf)}
                except ValueError as e:
                    raise HttpError(400, str(e))
            if len(parts) == 2:
                if method == "GET":
                    wf = store.get_workflow(wf_id)
                    if not wf:
                        raise HttpError(404, "No such workflow")
                    return {k: v for k, v in wf.items() if k not in ("pk", "sk", "gsi1pk", "gsi1sk")}
                if method == "PUT":
                    return save_wf(clean_wf(body_of(ev), wf_id))
                if method == "DELETE":
                    return delete_wf(wf_id)
    if parts[:1] == ["runs"]:
        if len(parts) == 1 and method == "GET":
            return list_runs()
        if len(parts) == 2 and method == "GET":
            return get_run(parts[1])
        if len(parts) == 3 and method == "POST" and parts[2] == "retry":
            return retry_run(parts[1])
        if len(parts) == 3 and method == "POST" and parts[2] == "stop":
            return stop_run(parts[1])
    if parts[:1] == ["keys"]:
        if len(parts) == 1 and method == "GET":
            return list_keys()
        if len(parts) == 2 and method == "PUT":
            return put_key(parts[1], body_of(ev))
        if len(parts) == 2 and method == "DELETE":
            return delete_key(parts[1])
    raise HttpError(404, f"No route for {method} {path}")


def handler(ev, _ctx):
    method = ev.get("requestContext", {}).get("http", {}).get("method", "GET")
    path = ev.get("rawPath", "/")
    try:
        return ok(route(method, path, ev))
    except HttpError as e:
        return ok({"error": str(e)}, e.code)
    except Exception as e:
        traceback.print_exc()
        return ok({"error": f"Server error: {e}"}, 500)
