"""Try a node on your own computer before you upload it.

  python tools/run_node_local.py nodes/kokoro_voice --inputs '{"script": "Hello there."}' --config '{}'

File inputs are refs: {"key": "/abs/path/to/file.jpg", "mime": "image/jpeg"}.
Outputs are written under ./local-store/.
"""
import argparse
import importlib.util
import inspect
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "sdk"))
from ytflow_sdk import BaseNode, validate_manifest  # noqa: E402
from ytflow_sdk.local import LocalContext  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument("node_dir")
ap.add_argument("--inputs", default="{}")
ap.add_argument("--config", default="{}")
ap.add_argument("--store", default="local-store")
a = ap.parse_args()

manifest = validate_manifest(json.load(open(os.path.join(a.node_dir, "node.json"))))
spec = importlib.util.spec_from_file_location("node_under_test", os.path.join(a.node_dir, "handler.py"))
mod = importlib.util.module_from_spec(spec)
sys.path.insert(0, a.node_dir)
spec.loader.exec_module(mod)
cls = next(c for _, c in inspect.getmembers(mod, inspect.isclass) if issubclass(c, BaseNode) and c is not BaseNode)
ctx = LocalContext(os.path.abspath(a.store), manifest["name"])
node = cls(ctx, manifest)
out = node.run(node.check_inputs(json.loads(a.inputs)), node.config_with_defaults(json.loads(a.config)))
print(json.dumps(out, indent=1))
