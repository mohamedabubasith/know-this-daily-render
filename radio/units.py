"""The 3 AM Radio Station: script (radio/voice/epNN.json) -> the sentence list indic/kayal_voice.py reads.
usage: python3 radio/units.py radio/voice/ep01.json OUTDIR > units.json"""
import json, sys
ep, out = json.load(open(sys.argv[1])), sys.argv[2]
units = [{"text": s, "out": f"{out}/line_{i:02d}_{j}.wav", "voice": ep["cast_voices"][ln["who"]], "lang": "ta"}
         for i, ln in enumerate(ep["lines"]) for j, s in enumerate(ln["say"])]
print(json.dumps(units, ensure_ascii=False, indent=1))
