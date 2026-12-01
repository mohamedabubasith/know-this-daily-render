#!/usr/bin/env python3
"""Push character_art.py to Kaggle as a private GPU script, wait for it, download the images.

    python3 push_kaggle.py jobs.json style_ref.jpg out_dir [--slug ktd-character-art]

Auth: the Kaggle API token (KGAT_...) is added to requests to api.kaggle.com by the environment's network proxy (or
set KAGGLE_API_TOKEN to send it yourself: Authorization: Bearer <token>).
"""
import base64, json, os, subprocess, sys, time
from pathlib import Path

API = "https://api.kaggle.com/v1/"

def call(method, body):
    hdr = ["-H", "Content-Type: application/json"]
    if os.environ.get("KAGGLE_API_TOKEN", "").startswith("KGAT_") and "proxy" not in os.environ["KAGGLE_API_TOKEN"]:
        hdr += ["-H", "Authorization: Bearer " + os.environ["KAGGLE_API_TOKEN"]]
    r = subprocess.run(["curl", "-s", "-m", "120", "-X", "POST", *hdr, "-d", json.dumps(body), API + method], capture_output=True, text=True)
    try:
        return json.loads(r.stdout)
    except Exception:
        return {"raw": r.stdout[:500], "err": r.stderr[:300]}

def main():
    jobs, ref, out = json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2]), Path(sys.argv[3])
    slug = sys.argv[sys.argv.index("--slug") + 1] if "--slug" in sys.argv else "ktd-character-art"
    src = (Path(__file__).parent / "character_art.py").read_text()
    src = src.replace("__JOBS__", json.dumps(jobs)).replace("__STYLE__", base64.b64encode(ref.read_bytes()).decode())
    who = call("kernels.KernelsApiService/ListKernels", {"group": "profile", "pageSize": 1})
    user = (who.get("kernels") or [{}])[0].get("ref", "/").split("/")[0]
    res = call("kernels.KernelsApiService/SaveKernel", {"slug": f"{user}/{slug}", "newTitle": slug, "text": src, "language": "python",
        "kernelType": "script", "isPrivate": True, "enableGpu": True, "enableInternet": True, "machineShape": "NvidiaTeslaT4"})
    print("save:", json.dumps(res)[:600])
    if "error" in res or not (res.get("ref") or res.get("url")):
        sys.exit(1)
    t0 = time.time()
    while True:
        time.sleep(60)
        st = call("kernels.KernelsApiService/GetKernelSessionStatus", {"userName": user, "kernelSlug": slug})
        s = str(st.get("status", st)).lower()
        print(f"{(time.time() - t0) / 60:5.1f} min  {s}", flush=True)
        if any(k in s for k in ("complete", "error", "cancel")):
            break
    files = call("kernels.KernelsApiService/ListKernelSessionOutput", {"userName": user, "kernelSlug": slug})
    out.mkdir(parents=True, exist_ok=True)
    for f in files.get("files", []):
        u, name = f.get("url"), f.get("fileName")
        if u and name:
            subprocess.run(["curl", "-s", "-L", "-m", "300", "-o", str(out / name), u])
            print("downloaded", name)
    if files.get("log"):
        (out / "kaggle.log").write_text(files["log"] if isinstance(files["log"], str) else json.dumps(files["log"]))

if __name__ == "__main__":
    main()
