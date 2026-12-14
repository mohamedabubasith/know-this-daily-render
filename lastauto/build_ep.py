"""The Last Auto: script (voice/epNN.json) -> cartoon-shorts episode files.
  python3 kaaykari/build_ep.py ep01 [VOICED_DIR]
Writes series/episodes/<ep>/short.json lines and cast.js (who speaks each line), and rec/line_NN.wav:
the voiced sentences of each line joined with a short pause, or, with no VOICED_DIR, placeholder hum of the
estimated length so the pictures can be timed before the voices exist."""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np

HERE = Path(__file__).parent
ep = sys.argv[1]
voiced = Path(sys.argv[2]) if len(sys.argv) > 2 else None
script = json.loads((HERE / "voice" / f"{ep}.json").read_text())
epd = HERE / "series" / "episodes" / ep
short = json.loads((epd / "short.json").read_text())
pace = json.loads((epd / "pace.json").read_text()) if (epd / "pace.json").exists() else {}
short["lines"] = [dict({"scene": ln["scene"], "say": " ".join(ln["say"]), "cap": ln["cap"]}, **pace.get(str(i), {})) for i, ln in enumerate(script["lines"])]
(epd / "short.json").write_text(json.dumps(short, ensure_ascii=False, indent=1))
(epd / "cast.js").write_text("window.WHO = " + json.dumps([ln["who"] for ln in script["lines"]]) + ";\n")
rec = epd / "rec"; rec.mkdir(exist_ok=True)
SR = 24000
sent = []
for i, ln in enumerate(script["lines"]):
    out = rec / f"line_{i:02d}.wav"
    if voiced:
        parts = [voiced / f"line_{i:02d}_{j}.wav" for j in range(len(ln["say"]))]
        with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False) as f:
            gap = Path(f.name + ".gap.wav")
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"anullsrc=r={SR}:cl=mono", "-t", "0.22", str(gap)], check=True)
            for j, p in enumerate(parts):
                if j: f.write(f"file '{gap}'\n")
                f.write(f"file '{p.resolve()}'\n")
        starts, at = [], 0.0
        for p in parts:
            starts.append(round(at, 3))
            at += float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(p)])) + 0.22
        sent.append(starts)
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", f.name, "-ar", str(SR), "-ac", "1", str(out)], check=True)
    else:
        n = sum(len(s) for s in ln["say"])
        d = n / 11 + 0.35 * (len(ln["say"]) - 1)
        t = np.arange(int(d * SR)) / SR
        env = np.clip(np.sin(2 * np.pi * 3.2 * t), 0, 1) ** 0.6 * 0.3 + 0.02
        w = env * np.sin(2 * np.pi * 180 * t)
        import wave
        with wave.open(str(out), "wb") as wv:
            wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(SR)
            wv.writeframes((w * 32767).astype("<i2").tobytes())
# where each sentence starts inside its line, read by mouth.py (exact, from the voiced sentence lengths)
if voiced: (epd / "sent.json").write_text(json.dumps(sent))
print("wrote", epd)
