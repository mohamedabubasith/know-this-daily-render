"""The Tamil narrator: Kayal by default and under her old cache key, another narrator under her own.
  python tests/test_narrator.py"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from shorts import pipeline as p

assert p.narrator_of({}) == "Kayal" and p.narrator_of({"narrator": "Nobody"}) == "Kayal"
assert p.narrator_of({"narrator": "Ahana"}) == "Ahana"
assert p.narrator_key({}) == p.INDIC_VOICE  # lines already cached for Kayal stay good
assert p.narrator_key({"narrator": "Ahana"}) == p.INDIC_VOICE + "-ahana"
assert p.narrator_of({"narrator": "Vasant"}) == "Vasant" and set(p.NARRATORS) == set(p.FILM_SCHEMA["properties"]["narrator"]["enum"])
assert "narrator" in p.FILM_SCHEMA["required"] and "narrator" in p.CARTOON_SCHEMA["required"]
print("narrator ok")
