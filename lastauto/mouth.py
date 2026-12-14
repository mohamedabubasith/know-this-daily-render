"""Lip-sync: the voice envelope of each line at 30 fps -> episodes/<ep>/mouth.js (window.MOUTH[line] = [0..1 per frame]),
and where each sentence of a line starts (window.SENT[line] = [seconds into the line, ...]) from the pauses between them."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
epd = Path(__file__).parent / "series" / "episodes" / sys.argv[1]
out, sent = [], []
for p in sorted((epd / "audio").glob("line_*.wav")):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(p), "-f", "s16le", "-ac", "1", "-ar", "24000", "-"])
    x = np.frombuffer(raw, "<i2").astype(np.float32) / 32768
    hop = 800
    rms = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x), hop)]) if len(x) else np.zeros(1)
    ref = np.percentile(rms, 90) or 1
    v = np.clip((rms / ref - 0.12) / 0.75, 0, 1)
    v = np.maximum(v, np.concatenate([[0], v[:-1]]) * 0.55)  # a little hold so the mouth does not flicker
    out.append([round(float(a), 2) for a in v])
    # sentence starts: speech resuming after at least 0.15 s of quiet (build_ep.py puts 0.22 s between sentences)
    quiet = rms < ref * 0.06
    starts, run = [0.0], 0
    for k, q in enumerate(quiet):
        if q: run += 1
        else:
            if run * hop / 24000 >= 0.15 and k * hop / 24000 > 0.3: starts.append(round(k * hop / 24000, 2))
            run = 0
    sent.append(starts)
if (epd / "sent.json").exists(): sent = json.loads((epd / "sent.json").read_text())   # exact starts from build_ep.py
(epd / "mouth.js").write_text("window.MOUTH = " + json.dumps(out) + ";\nwindow.SENT = " + json.dumps(sent) + ";\n")
print("mouth.js:", len(out), "lines")
