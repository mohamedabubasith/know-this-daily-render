# ytflow

A drag-and-drop workflow app for YouTube Shorts, in the style of n8n. You connect
nodes on a canvas (script → voice → stock media → render → Telegram), save the
workflow, and run it by hand or on a daily schedule. Every step is retried on
its own, and a failed run can be resumed from the step that failed.

## What runs where

| Part | On AWS today | Off AWS |
|---|---|---|
| Web app (React + React Flow) | Amplify Hosting | any static host |
| API (`core/api.py`) | API Gateway HTTP API + Lambda | any Python web server |
| Login | Cognito (first user only can sign up) | any OIDC/JWT provider |
| Run engine (`core/engine.py`) | Step Functions loop that calls the engine Lambda | a small queue worker that calls the same `engine.handler` actions |
| Light nodes (voice, stock, trigger, Telegram) | `ytflow-noderunner` Lambda (zip, CPU) | `runtime/lambda/Dockerfile` |
| Heavy nodes (render, OpenCode) | ECS Fargate Spot, public Node image + `runtime/worker/bootstrap.sh` | `runtime/worker/Dockerfile` |
| Data | DynamoDB table `ytflow` | Postgres/SQLite behind `core/store.py` |
| Files | S3 (media expires after 30 days) | MinIO or a disk folder |
| Keys | SSM Parameter Store `/ytflow/keys/*` | env vars or a secrets file |
| Daily triggers | EventBridge Scheduler | cron |

Workflows are stored as plain JSON (nodes, edges, pinned node versions), so they
move with you.

## Writing a node

A node is a folder with two files.

`node.json`:

```json
{
  "name": "my_node",
  "version": "1.0.0",
  "displayName": "My node",
  "description": "What it does.",
  "category": "Media",
  "runtime": "lambda",
  "inputs":  [{"name": "script", "type": "text", "required": true}],
  "outputs": [{"name": "audio", "type": "audio"}],
  "config":  [{"key": "speed", "label": "Speed", "type": "number", "default": 1.0}],
  "retry": {"maxAttempts": 3, "intervalSeconds": 10, "backoffRate": 4},
  "timeoutSeconds": 600
}
```

- Port types: `text`, `audio`, `images`, `video`, `json`, `any`. The canvas only
  lets you connect matching types.
- Config types: `string`, `text`, `number`, `boolean`, `select`, `key`. A `key`
  field holds the name of a secret saved on the Keys page.
- `runtime` is `lambda` (up to 15 minutes, CPU) or `worker` (container, up to 1 hour).

`handler.py`:

```python
from ytflow_sdk import BaseNode, NodeError, RetryableError

class MyNode(BaseNode):
    def run(self, inputs, config):
        cfg = self.config_with_defaults(config)
        self.check_inputs(inputs)
        self.log(f"working on {len(inputs['script'])} characters")
        # files: self.ctx.download(ref) -> local path, self.ctx.upload(path) -> ref
        # secrets: self.ctx.get_key("MY_KEY")
        # scratch files: self.ctx.path("out.wav")
        return {"audio": self.ctx.upload(self.ctx.path("out.wav"))}
```

Raise `NodeError` for problems a retry will not fix (bad settings, missing key).
Raise `RetryableError`, or any other exception, for problems worth retrying.

Test it on your own machine, then pack and upload:

```
python3 tools/run_node_local.py nodes/my_node --inputs '{"script": "Hello"}' --config '{}'
python3 tools/pack_node.py nodes/my_node --out dist
```

Upload `dist/my_node-1.0.0.zip` on the **Nodes** page. Versions can't be
replaced: to change a node, bump `version` and upload again. Each workflow pins
the version it was built with, so old workflows keep working. Pick the new
version in the node's settings panel to move a workflow over.

## Deploying on AWS

```
cd infra && python3 make_template.py > template.json
```

1. Create the stack with `Phase=1` (just the two buckets).
2. Upload `core.zip` (core + sdk), `runner.zip` (core + vendored kokoro-onnx,
   onnxruntime, numpy, soundfile, requests, pillow), the node zips under
   `nodes/<name>/<version>.zip`, and the Kokoro model under `models/kokoro/`.
3. Update the stack with `Phase=2` and the zip keys.
4. Invoke `ytflow-engine` with `{"action": "seed", "keys": [...node zip keys]}`.
5. Put the stack outputs into `web/dist/config.json` and deploy `web/dist` to Amplify.

## Cost and limits

- Lambda, DynamoDB, Step Functions, API Gateway and Cognito stay inside the free
  allowances at this volume.
- Fargate Spot: about 5 cents per OpenCode run and 5 to 20 cents per render.
- The worker installs ffmpeg and Python at start, which adds 1 to 2 minutes per
  heavy step. Building the Dockerfile image removes that wait.
- Retries fix crashes and timeouts, not a weak video. OpenCode's free model can
  still make a poor video on a run that succeeds.
