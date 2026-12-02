"""TEMPORARY test (remove after the owner has seen the stills): can a GitHub CPU runner make our pictures itself?

  python klein_cpu_test.py FASTSD_SRC OUT_DIR

FLUX.2-klein-4B (Apache-2.0), the int4 OpenVINO build rupeshs/flux2-klein-4b-int4-ov, loaded with FastSD CPU's own
pipeline class. Makes one character sheet, one plain cinematic picture, then three shots that take the sheet as a
reference picture, and times every step. No account and no GPU."""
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
JOBS = [
    ("1-sheet", dict(prompt=f"Character reference sheet on a plain cream background: {GIRL}. Three full-body views side by "
                            f"side: front view, side view, back view, same girl, same clothes, neutral standing pose. {STYLE}.",
                     width=1024, height=576), None),
    ("2-photo", dict(prompt="The Shore Temple of Mahabalipuram at sunrise, ancient granite towers against an orange sky, "
                            "waves washing over dark rocks in the foreground, mist over the sea, cinematic wide shot, "
                            "photorealistic, detailed stone carving, golden rim light", width=576, height=1024), None),
    ("3-shot-beach", dict(prompt=f"{GIRL}, the same girl as in the reference sheet, walking along a beach towards an ancient "
                                 f"stone temple at sunrise, seen from behind and a little to the side, footprints in wet sand. {STYLE}.",
                          width=576, height=1024), "1-sheet"),
    ("4-shot-face", dict(prompt=f"Close-up of the face of {GIRL}, the same girl as in the reference sheet, looking up in wonder "
                                f"with her mouth a little open, carved stone wall behind her, soft morning light. {STYLE}.",
                         width=576, height=1024), "1-sheet"),
    ("5-shot-lamp", dict(prompt=f"{GIRL}, the same girl as in the reference sheet, at night, holding a small brass oil lamp in "
                                f"both hands, its warm glow on her face, dark temple pillars around her, full body. {STYLE}.",
                         width=576, height=1024), "1-sheet"),
]
made = {}
for i, (name, args, ref) in enumerate(JOBS):
    t = time.monotonic()
    try:
        extra = {"image": [made[ref]]} if ref else {}
        if ref and ref not in made:
            raise RuntimeError(f"the reference picture {ref} was not made")
        img = pipe(num_inference_steps=4, guidance_scale=1.0, num_images_per_prompt=1,
                   generator=torch.Generator().manual_seed(100 + i), **args, **extra).images[0]
        img.save(out / f"{name}.png")
        made[name] = img
        times[name] = {"seconds": round(time.monotonic() - t, 1), "size": list(img.size), "reference": bool(ref)}
    except Exception:
        times[name] = {"seconds": round(time.monotonic() - t, 1), "error": traceback.format_exc()[-1500:]}
    times["peak_ram_gb"] = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6, 1)
    print(name, json.dumps(times[name])[:600], "| peak RAM GB:", times["peak_ram_gb"], flush=True)
    (out / "times.json").write_text(json.dumps(times, indent=1))
