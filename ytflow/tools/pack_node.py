"""Check a node folder and zip it for upload on the Nodes page.

  python tools/pack_node.py nodes/my_node      ->  my_node-1.0.0.zip
"""
import json
import os
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "sdk"))
from ytflow_sdk import validate_manifest  # noqa: E402


def pack(node_dir, out_dir="."):
    m = validate_manifest(json.load(open(os.path.join(node_dir, "node.json"))))
    if not os.path.exists(os.path.join(node_dir, "handler.py")):
        raise SystemExit("handler.py is missing")
    out = os.path.join(out_dir, f"{m['name']}-{m['version']}.zip")
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for root, _, files in os.walk(node_dir):
            for f in files:
                if "__pycache__" in root or f.endswith(".pyc"):
                    continue
                full = os.path.join(root, f)
                z.write(full, os.path.relpath(full, node_dir))
    return out


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="Validate node folders and zip them")
    ap.add_argument("folders", nargs="+")
    ap.add_argument("--out", default=".", help="folder for the zips")
    a = ap.parse_args()
    for d in a.folders:
        print(pack(d, a.out))
