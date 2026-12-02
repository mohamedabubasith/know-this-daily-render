"""TEMPORARY test (remove after the owner has seen the stills): can a GitHub CPU runner make our pictures itself?

  python klein2_upright_test.py FASTSD_SRC OUT_DIR

FLUX.2-klein-4B (Apache-2.0), the int4 OpenVINO build rupeshs/flux2-klein-4b-int4-ov, loaded with FastSD CPU's own
pipeline class. Second run: the first one gave wide pictures (1024 x 576) even where an upright one was asked. This run finds
out how to get upright pictures (576 x 1024) for Shorts: upright asked first, the model's shape set by hand, and a
reference picture put on an upright canvas. No account and no GPU."""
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
        "a small black bindi, wearing a teal pavadai skirt with a mustard-yellow blouse and a red cloth school bag")
STYLE = "soft hand-painted animation film style, warm light, clean shapes, gentle colours"
TEMPLE = ("The Shore Temple of Mahabalipuram at sunrise, ancient granite towers against an orange sky, waves washing over "
          "dark rocks in the foreground, mist over the sea, cinematic shot, photorealistic, detailed stone carving, golden rim light")
SHEET = (f"Character reference sheet on a plain cream background: {GIRL}. Three full-body views side by side: front view, "
         f"side view, back view, same girl, same clothes, neutral standing pose. {STYLE}.")
BEACH = (f"{GIRL}, the same girl as in the reference sheet, walking along a beach towards an ancient stone temple at sunrise, "
         f"seen from behind and a little to the side, footprints in wet sand. One girl only, upright picture. {STYLE}.")
FACE = (f"Close-up of the face of {GIRL}, the same girl as in the reference picture, looking up in wonder with her mouth a "
        f"little open, carved stone wall behind her, soft morning light. One girl only, upright picture. {STYLE}.")
# Third run. The second one showed: the model keeps the shape of its first picture (upright asked first gives 576 x 1024),
# and setting another shape by hand needs more memory than the machine has (the process was killed). So every picture
# here is upright, and the character reference is an upright one too.
# (name, picture arguments, reference picture or None, nothing)
JOBS = [
    ("1-temple", dict(prompt=TEMPLE, width=576, height=1024), None, None),
    ("2-girl", dict(prompt=f"Character reference on a plain cream background: {GIRL}. One full-body front view, neutral "
                           f"standing pose, whole figure in the picture from head to feet. Upright picture. {STYLE}.",
                    width=576, height=1024), None, None),
    ("3-shot-beach", dict(prompt=BEACH, width=576, height=1024), "girl", None),
    ("4-shot-face", dict(prompt=FACE, width=576, height=1024), "girl", None),
]
made = {}
for i, (name, args, ref, before) in enumerate(JOBS):
    t = time.monotonic()
    try:
        if before:
            before()
        extra = {}
        if ref:
            if "2-girl" not in made:
                raise RuntimeError("the reference picture was not made")
            extra = {"image": [made["2-girl"]]}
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
