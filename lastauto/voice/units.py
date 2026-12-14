"""Turn a The Last Auto (Kadaisi Auto) episode script into the sentence list indic/kayal_voice.py reads.
usage: python3 lastauto/voice/units.py lastauto/voice/ep01.json OUTDIR > units.json
Each sentence becomes OUTDIR/line_LL_S.wav in the speaking character's Maya 2 Native voice (Tamil)."""
import json, sys
ep, out = json.load(open(sys.argv[1])), sys.argv[2]
units = [{"text": s, "out": f"{out}/line_{i:02d}_{j}.wav", "voice": ep["cast_voices"][ln["who"]], "lang": "ta"}
         for i, ln in enumerate(ep["lines"]) for j, s in enumerate(ln["say"])]
print(json.dumps(units, ensure_ascii=False, indent=1))
