import os
import re

import numpy as np
import soundfile as sf

from ytflow_sdk import BaseNode, NodeError

MODEL_DIR = os.environ.get("KOKORO_DIR", "/opt/kokoro")
_engine = None


def engine():
    global _engine
    if _engine is None:
        from kokoro_onnx import Kokoro
        _engine = Kokoro(os.path.join(MODEL_DIR, "kokoro-v1.0.int8.onnx"),
                         os.path.join(MODEL_DIR, "voices-v1.0.bin"))
    return _engine


def sentences(text):
    text = re.sub(r"\s+", " ", text or "").strip()
    parts = re.split(r"(?<=[.!?\u0964])\s+", text)
    return [p for p in parts if p]


class KokoroVoiceNode(BaseNode):
    def run(self, inputs, config):
        lines = sentences(inputs.get("script"))
        if not lines:
            raise NodeError("The script is empty")
        k = engine()
        rate = 24000
        gap = np.zeros(int(rate * float(config["pause"])), dtype=np.float32)
        chunks, captions, t = [], [], 0.0
        for i, line in enumerate(lines):
            audio, rate = k.create(line, voice=config["voice"], speed=float(config["speed"]), lang=config["lang"])
            audio = np.asarray(audio, dtype=np.float32)
            dur = len(audio) / rate
            captions.append({"text": line, "start": round(t, 3), "end": round(t + dur, 3)})
            chunks += [audio, gap]
            t += dur + len(gap) / rate
            self.log(f"line {i + 1}/{len(lines)}: {dur:.1f} s")
        path = self.ctx.path("voice.wav")
        sf.write(path, np.concatenate(chunks), rate)
        ref = self.ctx.upload(path, "audio/wav", extra={"seconds": round(t, 2)})
        return {"audio": ref, "captions": captions}
