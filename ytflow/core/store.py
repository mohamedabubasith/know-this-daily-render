"""Data access shared by the API and the engine (DynamoDB single table + S3).

Item layout (pk / sk):
  WF#<id>      / META          a workflow: name, nodes, edges (our own JSON format)
  RUN#<id>     / META          a run: snapshot of the workflow, status, times
  RUN#<id>     / NODE#<nodeId> one node of a run: status, attempt, outputs, error, logs
  REG#<name>   / V#<version>   a registered node package version (manifest)
GSI gsi1 (gsi1pk / gsi1sk) lists: "WF" by update time, "RUNS" by start time, "REG" by name.
"""
import json
import os
import secrets
import time
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Key

TABLE = os.environ["TABLE_NAME"]
SM_ARN = os.environ.get("STATE_MACHINE_ARN", "")
ddb = boto3.resource("dynamodb")
table = ddb.Table(TABLE)
sfn = boto3.client("stepfunctions")


def plain(o):
    if isinstance(o, Decimal):
        return int(o) if o == int(o) else float(o)
    if isinstance(o, list):
        return [plain(x) for x in o]
    if isinstance(o, dict):
        return {k: plain(v) for k, v in o.items()}
    return o


def ddbval(o):
    return json.loads(json.dumps(o), parse_float=Decimal)


def new_id():
    return f"{int(time.time() * 1000):012x}{secrets.token_hex(3)}"


def vkey(v):
    return tuple(int(x) for x in v.split("."))


def query_all(**kw):
    items, start = [], None
    while True:
        if start:
            kw["ExclusiveStartKey"] = start
        r = table.query(**kw)
        items += r["Items"]
        start = r.get("LastEvaluatedKey")
        if not start:
            return [plain(i) for i in items]


def registry():
    """{name: {version: manifest}}"""
    out = {}
    for i in query_all(IndexName="gsi1", KeyConditionExpression=Key("gsi1pk").eq("REG")):
        out.setdefault(i["name"], {})[i["version"]] = i["manifest"]
    return out


def topo_order(nodes, edges):
    ids = [n["id"] for n in nodes]
    indeg = {i: 0 for i in ids}
    nxt = {i: [] for i in ids}
    for e in edges:
        if e["source"] in indeg and e["target"] in indeg:
            indeg[e["target"]] += 1
            nxt[e["source"]].append(e["target"])
    order, ready = [], [i for i in ids if indeg[i] == 0]
    while ready:
        i = ready.pop(0)
        order.append(i)
        for t in nxt[i]:
            indeg[t] -= 1
            if indeg[t] == 0:
                ready.append(t)
    if len(order) != len(ids):
        raise ValueError("The workflow has a loop; nodes must flow one way")
    return order


def check_workflow(wf, reg=None):
    reg = reg if reg is not None else registry()
    nodes, edges = wf.get("nodes", []), wf.get("edges", [])
    if not nodes:
        raise ValueError("The workflow has no nodes")
    for n in nodes:
        if n.get("type") not in reg or n.get("version") not in reg[n["type"]]:
            raise ValueError(f"Node '{n.get('label') or n.get('id')}' uses {n.get('type')} {n.get('version')}, which isn't installed")
    topo_order(nodes, edges)
    return reg


def get_workflow(wf_id):
    r = table.get_item(Key={"pk": f"WF#{wf_id}", "sk": "META"}).get("Item")
    return plain(r) if r else None


def create_run(wf, trigger="manual"):
    reg = check_workflow(wf)
    run_id = new_id()
    now = int(time.time())
    snapshot = {"nodes": wf["nodes"], "edges": wf.get("edges", [])}
    table.put_item(Item=ddbval({
        "pk": f"RUN#{run_id}", "sk": "META", "id": run_id, "workflowId": wf["id"], "workflowName": wf.get("name", ""),
        "status": "queued", "trigger": trigger, "createdAt": now, "workflow": snapshot,
        "gsi1pk": "RUNS", "gsi1sk": f"{now:012d}#{run_id}"}))
    start_execution(run_id, resume=False)
    return run_id


def start_execution(run_id, resume):
    r = sfn.start_execution(stateMachineArn=SM_ARN, name=f"{run_id}-{new_id()[-6:]}",
                            input=json.dumps({"runId": run_id, "resume": resume}))
    table.update_item(Key={"pk": f"RUN#{run_id}", "sk": "META"}, UpdateExpression="SET executionArn = :a",
                      ExpressionAttributeValues={":a": r["executionArn"]})
