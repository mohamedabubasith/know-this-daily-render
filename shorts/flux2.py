"""Pictures with FLUX.2-klein-4B (Apache-2.0) on this machine's CPU: the int4 OpenVINO build, through FastSD CPU's
pipeline class (MIT). Runs in its own venv (see render.yml, pictures job), so it imports nothing from the pipeline.

  python -I shorts/flux2.py FASTSD_SRC JOBS.json

JOBS.json: [{"out": "x.png", "prompt": "...", "refs": ["cast-a.png"], "seed": 7}, ...]. Every picture is upright
576 x 1024 (the model keeps the shape of its reference pictures, so the references are upright too). A job whose out
already exists is skipped; a failed job is reported and the rest go on (the pipeline falls back to its other sources).
Prints one JSON line per picture and exits 1 if any failed.
"""
import importlib.util
import json
import sys
import time
import traceback
from pathlib import Path

MODEL = "rupeshs/flux2-klein-4b-int4-ov"
W, H, STEPS = 576, 1024, 4


def combine(refs):
    """The shot's characters side by side on one upright cream page (the model keeps its references' shape)."""
    from PIL import Image
    page = Image.new("RGB", (W, H), (250, 244, 228))
    cell = W // len(refs)
    for i, r in enumerate(refs):
        r = r.copy()
        r.thumbnail((cell, H))
        page.paste(r, (i * cell + (cell - r.width) // 2, (H - r.height) // 2))
    return page


def main() -> int:
    src, jobs = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text())
    todo = [j for j in jobs if not Path(j["out"]).exists()]
    if not todo:
        return 0
    spec = importlib.util.spec_from_file_location("ovklein", src / "src/backend/openvino/ov_flux2klein_pipeline.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    import torch
    from PIL import Image

    t = time.monotonic()
    pipe = mod.OVFlux2KleinPipeline.from_pretrained(MODEL, ov_config={"CACHE_DIR": ""}, device="CPU")
    print(json.dumps({"loaded_s": round(time.monotonic() - t, 1)}), flush=True)
    failed = 0
    for j in todo:
        t = time.monotonic()
        try:
            refs = [Image.open(r).convert("RGB") for r in j.get("refs", []) if Path(r).exists()]
            if len(refs) > 1:  # one reference is about a third faster than two: this shot's characters side by side
                refs = [combine(refs)]
            extra = {"image": refs} if refs else {}
            img = pipe(prompt=j["prompt"], width=W, height=H, num_inference_steps=STEPS, guidance_scale=1.0,
                       num_images_per_prompt=1, generator=torch.Generator().manual_seed(int(j.get("seed", 7))), **extra).images[0]
            tmp = Path(j["out"]).with_suffix(".part.png")
            img.save(tmp)
            tmp.replace(j["out"])
            print(json.dumps({"out": Path(j["out"]).name, "s": round(time.monotonic() - t, 1), "refs": len(j.get("refs", []))}), flush=True)
        except Exception:
            failed += 1
            print(json.dumps({"out": Path(j["out"]).name, "error": traceback.format_exc()[-800:]}), flush=True)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
