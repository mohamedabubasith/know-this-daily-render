"""TEMPORARY test, step 2: can a GitHub CPU runner make a still picture talk?   python talking_test.py OUT_DIR WAV

ampixa/talkinghead (Apache-2.0): one front-facing photo and a speech clip in, a lip-synced talking-head video out.
The speech is one Tamil sentence in Ahana's voice (about 5 seconds). Times every run and keeps going after a failure."""
import json, os, resource, sys, time, traceback
from pathlib import Path

import ampixa_talkinghead as th

out, wav = Path(sys.argv[1]), sys.argv[2]
res = {"cpus": os.cpu_count()}
for r in ("auto", "realtime"):
    try:
        rep = th.device_report(renderer=r)
        res[f"device_{r}"] = {k: rep.get(k) for k in ("backend", "ms_per_frame", "tier")}
    except Exception:
        res[f"device_{r}"] = {"error": traceback.format_exc()[-600:]}
    print("device", r, json.dumps(res[f"device_{r}"], default=str)[:500], flush=True)

RUNS = [("real", "auto"), ("cartoon", "auto"), ("real", "realtime")]
for face, renderer in RUNS:
    name = f"talk-{face}-{renderer}"
    t = time.monotonic()
    try:
        av = th.Avatar(str(out / f"portrait-{face}.png"), renderer=renderer)
        loaded = time.monotonic() - t
        av.speak(wav, str(out / f"{name}.mp4"), seed=1)
        res[name] = {"seconds": round(time.monotonic() - t, 1), "load_seconds": round(loaded, 1),
                     "stats": json.loads(json.dumps(getattr(av, "last_stats", None), default=str))}
    except Exception:
        res[name] = {"seconds": round(time.monotonic() - t, 1), "error": traceback.format_exc()[-1500:]}
    res["peak_ram_gb"] = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6, 1)
    print(name, json.dumps(res[name], default=str)[:900], "| peak RAM GB:", res["peak_ram_gb"], flush=True)
    (out / "talking-times.json").write_text(json.dumps(res, indent=1, default=str))
