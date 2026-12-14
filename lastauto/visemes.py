"""Mouth shapes from the Tamil words: each sentence is cut into syllables (Tamil is syllable-timed), each syllable gets
the mouth shape of its vowel (A open, E wide, U round) with a closed-lips beat for ம ப வ, and the syllables are spread
over the stretches where the voice actually sounds. Writes window.VIS[line] = one letter per 30 fps frame
('A' 'E' 'U' 'M', '-' for silence) into episodes/<ep>/visemes.js.
Usage: python3 visemes.py ep01 voiced/ep01"""
import json, subprocess, sys
from pathlib import Path
import numpy as np

ep, voiced = sys.argv[1], Path(sys.argv[2])
root = Path(__file__).parent
script = json.loads((root / "voice" / f"{ep}.json").read_text())
epd = root / "series" / "episodes" / ep
SENT = json.loads((epd / "sent.json").read_text())
FPS, SR = 30, 24000

IND = {"அ": "A", "ஆ": "A:", "இ": "E", "ஈ": "E:", "உ": "U", "ஊ": "U:", "எ": "E", "ஏ": "E:", "ஐ": "A:", "ஒ": "U", "ஓ": "U:", "ஔ": "U:"}
SIGN = {"ா": "A:", "ி": "E", "ீ": "E:", "ு": "U", "ூ": "U:", "ெ": "E", "ே": "E:", "ை": "A:", "ொ": "U", "ோ": "U:", "ௌ": "U:"}
LIPS = set("மபவ")
PULLI = "்"

def syllables(text):
    """[(shape, weight)] for a Tamil sentence"""
    out, i = [], 0
    while i < len(text):
        c = text[i]
        if c in IND:
            v = IND[c]; out.append((v[0], 1.5 if v.endswith(":") else 1)); i += 1; continue
        if "க" <= c <= "ஹ":
            nxt = text[i + 1] if i + 1 < len(text) else ""
            if nxt == PULLI:                      # a consonant that closes the syllable
                if c in LIPS: out.append(("M", .45))
                elif out: out[-1] = (out[-1][0], out[-1][1] + .3)
                i += 2; continue
            if c in LIPS: out.append(("M", .35))
            if nxt in SIGN:
                v = SIGN[nxt]; out.append((v[0], 1.5 if v.endswith(":") else 1)); i += 2
            else:
                out.append(("A", 1)); i += 1
            continue
        i += 1
    return out

def env(path):
    raw = subprocess.check_output(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-ac", "1", "-ar", str(SR), "-"])
    x = np.frombuffer(raw, "<i2").astype(np.float32) / 32768
    hop = SR // FPS
    r = np.array([np.sqrt(np.mean(x[k:k + hop] ** 2)) for k in range(0, len(x), hop)])
    return r > max(np.percentile(r, 90), 1e-4) * .1

vis = []
lines = json.loads((epd / "timeline.json").read_text())["lines"]
for li, ln in enumerate(script["lines"]):
    frames = ["-"] * int(round(lines[li]["d"] * FPS) + 2)
    for si, text in enumerate(ln["say"]):
        on = env(voiced / f"line_{li:02d}_{si}.wav")
        idx = np.nonzero(on)[0]
        syl = syllables(text)
        if not len(idx) or not syl: continue
        w = np.cumsum([s[1] for s in syl]); w = w / w[-1]
        off = int(round(SENT[li][si] * FPS))
        for n, k in enumerate(idx):              # the n-th sounding frame falls in the syllable at that share of the sentence
            q = (n + .5) / len(idx)
            j = int(np.searchsorted(w, q))
            if off + k < len(frames): frames[off + k] = syl[min(j, len(syl) - 1)][0]
    vis.append("".join(frames))
(epd / "visemes.js").write_text("window.VIS = " + json.dumps(vis) + ";\n")
for li, v in enumerate(vis): print(li, v[:90])
