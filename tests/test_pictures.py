"""The picture fallbacks: a busy source is asked again, every source is in the report, the account is never used.
  python tests/test_pictures.py"""
import os
import sys
import tempfile
import urllib.error
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from shorts import pipeline as p

p.time.sleep = lambda s: None  # no real waiting
p.POLL_GAP = 0
p._hf_token = lambda: "x"  # a saved token must change nothing: pictures are made as a guest only
p.run = lambda *a, **k: None  # no ffmpeg
os.environ.pop("GEMINI_API_KEY", None)  # no key: Gemini is skipped


def no_quota(space, prompt, seed):
    raise RuntimeError("You have exceeded your GPU quota")


with tempfile.TemporaryDirectory() as tmp:
    dest = Path(tmp) / "a.jpg"

    # Pollinations says "busy" twice, then gives a picture: the third try wins.
    calls = []

    class Jpeg:
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def read(self): return b"\xff\xd8rest"

    def busy_twice(req, timeout=0):
        calls.append(1)
        if len(calls) < 3:
            raise urllib.error.HTTPError("u", 503, "at its limit", {}, None)
        return Jpeg()

    p._gradio_image = no_quota
    p.urllib.request.urlopen = busy_twice
    assert p.picture("apple", 1, dest, set()) == "pollinations" and len(calls) == 3

    # Nothing works: the report names all three sources, and no source runs on the owner's account.
    def always_busy(req, timeout=0):
        raise urllib.error.HTTPError("u", 503, "at its limit", {}, None)

    p.urllib.request.urlopen = always_busy
    try:
        p.picture("apple", 1, dest, set())
        raise SystemExit("expected a StepError")
    except p.StepError as e:
        text = str(e)
        assert "Z-Image-Turbo (guest)" in text and "FLUX.1-schnell (guest)" in text and "pollinations" in text, text
        assert text.count(" | ") == 2, text
    # With a Gemini key, Gemini draws when the guest quota is spent, before Pollinations.
    os.environ["GEMINI_API_KEY"] = "k"
    p.gemini_draw = lambda prompt, refs, out: True
    assert p.picture("apple", 1, dest, set()) == p.GEMINI_LABEL
    # Gemini draws nothing: it is asked once per run, then Pollinations.
    asked = []
    p.gemini_draw = lambda prompt, refs, out: asked.append(1) and False
    p.urllib.request.urlopen = lambda req, timeout=0: Jpeg()
    spent = set()
    assert p.picture("apple", 1, dest, spent) == "pollinations" and p.picture("apple", 2, dest, spent) == "pollinations"
    assert len(asked) == 1, asked
    os.environ.pop("GEMINI_API_KEY")
assert all(isinstance(s, str) for s in p.SOURCES) and len(p.SOURCES) == 4
print("pictures ok")
