"""TEMPORARY (remove after the check): does the GEMINI_API_KEY secret work for pictures? Prints results, never the key."""
import json, os, sys, urllib.request, urllib.error
from pathlib import Path
sys.path.insert(0, ".")
key = "".join((os.environ.get("GEMINI_API_KEY") or "").split())
print("key present:", bool(key), "length:", len(key))
req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", headers={"x-goog-api-key": key})
try:
    with urllib.request.urlopen(req, timeout=60) as r:
        models = [m["name"] for m in json.loads(r.read()).get("models", [])]
    print("image models:", [m for m in models if "image" in m or "imagen" in m])
except urllib.error.HTTPError as e:
    print("model list failed:", e.code, e.read()[:400].decode(errors="replace"))
from shorts import pipeline as p
for model in ["gemini-2.5-flash-image", "gemini-3.1-flash-image-preview"]:
    p.GEMINI_MODEL = model
    ok = p.gemini_draw("A cute cartoon baby elephant standing in a sunny temple courtyard.", [], Path(f"check-{model}.png"))
    print("draw", model, "->", ok, Path(f"check-{model}.png").stat().st_size if ok else "")
