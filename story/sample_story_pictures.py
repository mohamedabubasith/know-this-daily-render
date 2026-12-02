"""TEMPORARY (remove after the owner has judged the sample): the pictures of one 15-second sample story.

  python sample_story_pictures.py FASTSD_SRC OUT_DIR

FLUX.2-klein-4B (Apache-2.0), the int4 OpenVINO build rupeshs/flux2-klein-4b-int4-ov, on this runner's CPU: one
reference picture of the girl, then four story shots that take it as the reference. Every picture is upright
(576 x 1024): the model keeps the shape of its first picture. No account and no GPU."""
import importlib.util, json, os, resource, sys, time, traceback
from pathlib import Path

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
spec = importlib.util.spec_from_file_location("ovklein", src / "src/backend/openvino/ov_flux2klein_pipeline.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
import torch

times = {"cpus": os.cpu_count()}
t = time.monotonic()
pipe = mod.OVFlux2KleinPipeline.from_pretrained("rupeshs/flux2-klein-4b-int4-ov", ov_config={"CACHE_DIR": ""}, device="CPU")
times["load_s"] = round(time.monotonic() - t, 1)
print(f"loaded in {times['load_s']}s on {times['cpus']} CPUs", flush=True)

GIRL = ("Meenu, a 9-year-old Tamil girl with two short braids tied with yellow ribbons, a round face, big dark eyes, "
        "a small black bindi, wearing a mustard-yellow collared shirt, a long teal skirt, brown sandals and a red school backpack")
STYLE = "soft hand-painted animation film style, warm light, clean shapes, gentle colours"
SAME = "the same girl as in the reference picture, one girl only, upright picture"
# (name, picture arguments, reference picture or None, nothing)
JOBS = [
    ("0-girl", f"Character reference on a plain cream background: {GIRL}. One full-body front view, neutral standing pose, "
               f"whole figure in the picture from head to feet. Upright picture. {STYLE}.", None),
    ("1-beach", f"{GIRL}, {SAME}, running happily along a beach at sunrise towards an ancient stone shore temple far ahead, "
                f"seen from behind and a little to the side, arms swinging, braids flying, footprints in wet sand, gentle "
                f"waves on the left, big orange sun low over the sea. {STYLE}.", "girl"),
    ("2-door", f"{GIRL}, {SAME}, standing on the right in front of a tall ancient carved granite temple wall, pointing in "
               f"surprise at a small old wooden door set low in the wall on the left, the door a little open with warm golden "
               f"light leaking out, morning light, her face seen from the side with wide eyes. {STYLE}.", "girl"),
    ("3-lamp", f"Inside a dark ancient stone temple chamber with carved pillars, a small brass oil lamp burns alone on a stone "
               f"pedestal in the middle, its warm glow lighting the dust in the air. {GIRL}, {SAME}, stands small at the "
               f"doorway on the left looking in with wonder, blue morning light behind her. {STYLE}.", "girl"),
    ("4-glow", f"{GIRL}, {SAME}, holding a glowing brass oil lamp up in both hands, laughing with joy, bright golden light "
               f"flooding the carved stone pillars and ceiling of the temple around her, sparkles of light in the air, "
               f"seen from the front, from the waist up. {STYLE}.", "girl"),
]
JOBS = [(n, dict(prompt=pr, width=576, height=1024), ref, None) for n, pr, ref in JOBS]
made = {}
for i, (name, args, ref, before) in enumerate(JOBS):
    t = time.monotonic()
    try:
        if before:
            before()
        extra = {}
        if ref:
            if "0-girl" not in made:
                raise RuntimeError("the reference picture was not made")
            extra = {"image": [made["0-girl"]]}
        img = pipe(num_inference_steps=4, guidance_scale=1.0, num_images_per_prompt=1,
                   generator=torch.Generator().manual_seed(100 + i), **args, **extra).images[0]
        img.save(out / f"{name}.png")
        made[name] = img
        times[name] = {"seconds": round(time.monotonic() - t, 1), "asked": [args["width"], args["height"]], "got": list(img.size), "reference": ref}
    except Exception:
        times[name] = {"seconds": round(time.monotonic() - t, 1), "asked": [args["width"], args["height"]], "error": traceback.format_exc()[-1500:]}
    times["peak_ram_gb"] = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6, 1)
    print(name, json.dumps(times[name])[:700], "| peak RAM GB:", times["peak_ram_gb"], flush=True)
    (out / "times.json").write_text(json.dumps(times, indent=1))
