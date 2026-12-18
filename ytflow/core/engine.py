"""The engine's Lambda: every Step Functions step that needs logic lands here.

Step Functions only moves through the steps; the run's data, each node's state and
every retry decision live here and in DynamoDB. So the same logic could later be
driven by another queue or scheduler (for example a small worker loop on your own server).
"""
import time

import store
from store import table, plain, ddbval


def node_key(run_id, node_id):
    return {"pk": f"RUN#{run_id}", "sk": f"NODE#{node_id}"}


def prepare(ev):
    run_id, resume = ev["runId"], ev.get("resume", False)
    run = plain(table.get_item(Key={"pk": f"RUN#{run_id}", "sk": "META"})["Item"])
    wf = run["workflow"]
    reg = store.registry()
    order = store.topo_order(wf["nodes"], wf["edges"])
    byid = {n["id"]: n for n in wf["nodes"]}
    done = set()
    if resume:
        for i in store.query_all(KeyConditionExpression="pk = :p AND begins_with(sk, :s)",
                                 ExpressionAttributeValues={":p": f"RUN#{run_id}", ":s": "NODE#"}):
            if i.get("status") == "succeeded":
                done.add(i["sk"][5:])
    steps = []
    for nid in order:
        if nid in done:
            continue
        n = byid[nid]
        m = reg[n["type"]][n["version"]]
        steps.append({"nodeId": nid, "runtime": m["runtime"], "timeout": int(m.get("timeoutSeconds", 840))})
        table.put_item(Item=ddbval({**node_key(run_id, nid), "status": "pending", "attempt": 0,
                                    "type": n["type"], "version": n["version"],
                                    "label": n.get("label") or m["displayName"]}))
    table.update_item(Key={"pk": f"RUN#{run_id}", "sk": "META"},
                      UpdateExpression="SET #s = :s, startedAt = :t REMOVE finishedAt, #e",
                      ExpressionAttributeNames={"#s": "status", "#e": "error"},
                      ExpressionAttributeValues={":s": "running", ":t": int(time.time())})
    return {"steps": steps}


def start_attempt(ev):
    table.update_item(Key=node_key(ev["runId"], ev["nodeId"]),
                      UpdateExpression="SET #s = :s, attempt = :a, startedAt = :t REMOVE #e, retryable",
                      ExpressionAttributeNames={"#s": "status", "#e": "error"},
                      ExpressionAttributeValues={":s": "running", ":a": int(ev["attempt"]), ":t": int(time.time())})
    return {}


def verify(ev):
    item = table.get_item(Key=node_key(ev["runId"], ev["nodeId"])).get("Item", {})
    if item.get("status") != "succeeded":
        raise RuntimeError(f"Node did not finish (status {item.get('status')})")
    return {}


def decide(ev):
    """Lambda-side retry policy: read the node's own retry settings and what went wrong."""
    run_id, node_id, attempt = ev["runId"], ev["nodeId"], int(ev["attempt"])
    item = plain(table.get_item(Key=node_key(run_id, node_id)).get("Item", {}))
    reg = store.registry()
    policy = reg.get(item.get("type"), {}).get(item.get("version"), {}).get("retry", {})
    max_attempts = int(policy.get("maxAttempts", 3))
    err = item.get("error") if item.get("status") == "attempt_failed" else None
    if not err:  # crashed or timed out before it could record anything
        cause = (ev.get("error") or {}).get("Cause") or (ev.get("error") or {}).get("Error") or "stopped"
        err = f"The node stopped before finishing: {str(cause)[:600]}"
    retryable = item.get("retryable", True)
    history = item.get("history", []) + [{"attempt": attempt, "error": err[:500], "at": int(time.time())}]
    if retryable and attempt < max_attempts:
        wait = min(900, int(float(policy.get("intervalSeconds", 10)) * float(policy.get("backoffRate", 2)) ** (attempt - 1)))
        table.update_item(Key=node_key(run_id, node_id),
                          UpdateExpression="SET #s = :s, #e = :e, history = :h, nextAttemptAt = :n",
                          ExpressionAttributeNames={"#s": "status", "#e": "error"},
                          ExpressionAttributeValues=ddbval({":s": "retrying", ":e": err, ":h": history,
                                                            ":n": int(time.time()) + wait}))
        return {"retry": True, "wait": wait, "attempt": attempt + 1}
    table.update_item(Key=node_key(run_id, node_id),
                      UpdateExpression="SET #s = :s, #e = :e, history = :h",
                      ExpressionAttributeNames={"#s": "status", "#e": "error"},
                      ExpressionAttributeValues=ddbval({":s": "failed", ":e": err, ":h": history}))
    return {"retry": False, "wait": 0, "attempt": attempt}


def finish(ev):
    expr, vals = "SET #s = :s, finishedAt = :t", {":s": ev["status"], ":t": int(time.time())}
    if ev.get("error"):
        expr += ", #e = :e"
        vals[":e"] = str(ev["error"])[:1000]
    table.update_item(Key={"pk": f"RUN#{ev['runId']}", "sk": "META"}, UpdateExpression=expr,
                      ExpressionAttributeNames={"#s": "status", "#e": "error"} if ev.get("error") else {"#s": "status"},
                      ExpressionAttributeValues=vals)
    return {}


def scheduled(ev):
    wf = store.get_workflow(ev["workflowId"])
    if not wf:
        return {"skipped": "workflow deleted"}
    return {"runId": store.create_run(wf, trigger="schedule")}


def seed(ev):
    """Register built-in node packages already uploaded to S3 (nodes/<name>/<version>.zip)."""
    import io
    import json as _json
    import os
    import zipfile
    import boto3
    s3 = boto3.client("s3")
    bucket = os.environ["ARTIFACT_BUCKET"]
    done = []
    for key in ev["keys"]:
        z = zipfile.ZipFile(io.BytesIO(s3.get_object(Bucket=bucket, Key=key)["Body"].read()))
        from ytflow_sdk import validate_manifest
        m = validate_manifest(_json.loads(z.read("node.json")))
        table.put_item(Item=ddbval({"pk": f"REG#{m['name']}", "sk": f"V#{m['version']}", "name": m["name"],
                                    "version": m["version"], "manifest": m, "builtin": True,
                                    "uploadedAt": int(time.time()), "gsi1pk": "REG",
                                    "gsi1sk": f"{m['name']}#{m['version']}"}))
        done.append(f"{m['name']} {m['version']}")
    return {"registered": done}


ACTIONS = {f.__name__: f for f in (prepare, start_attempt, verify, decide, finish, scheduled, seed)}


def handler(ev, _ctx):
    return ACTIONS[ev["action"]](ev)
