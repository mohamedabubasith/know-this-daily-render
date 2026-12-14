"""Lip-sync: the voice envelope of each line at 30 fps -> episodes/<ep>/mouth.js (window.MOUTH[line] = [0..1 per frame])."""
import json, subprocess, sys
from pathlib import Path
import numpy as np
epd = Path(__file__).parent / "series" / "episodes" / sys.argv[1]
out = []
for p in sorted((epd / "audio").glob("line_*.wav")):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(p), "-f", "s16le", "-ac", "1", "-ar", "24000", "-"])
    x = np.frombuffer(raw, "<i2").astype(np.float32) / 32768
    hop = 800
    rms = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x), hop)]) if len(x) else np.zeros(1)
    ref = np.percentile(rms, 90) or 1
    v = np.clip((rms / ref - 0.12) / 0.75, 0, 1)
    v = np.maximum(v, np.concatenate([[0], v[:-1]]) * 0.55)  # a little hold so the mouth does not flicker
    out.append([round(float(a), 2) for a in v])
(epd / "mouth.js").write_text("window.MOUTH = " + json.dumps(out) + ";\n")
print("mouth.js:", len(out), "lines")
