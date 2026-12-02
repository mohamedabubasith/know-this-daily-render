"""TEMPORARY test (remove after the owner has seen the stills): can a GitHub CPU runner make our pictures itself?

  python klein_cpu_test.py FASTSD_SRC OUT_DIR

FLUX.3 Image Klein, the 4-step int4 OpenVINO build rupeshs/flux3-image-klein-int4-ov (FLUX Kommunity License: the
owner agreed to it on 2026-12-02), loaded with FastSD CPU's own pipeline class, which needs only OpenVINO and NumPy.
Makes one character sheet, two plain cinematic pictures (small and larger), then three upright shots that take the
sheet as a reference picture, and times every step. No account and no GPU.
The first run of this test used FLUX.2-klein-4B: about 80 s a picture, 165 s with a reference, 14.9 GB of memory."""
import importlib.util, json, os, resource, sys, time, traceback
from pathlib import Path

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
spec = importlib.util.spec_from_file_location("ovklein3", src / "src/backend/openvino/ov_flux3_image_klein_pipeline.py")
mod = importlib.util.module_from_spec(spec)
sys.modules["ovklein3"] = mod  # its dataclasses look the module up by name
spec.loader.exec_module(mod)

times = {"model": "flux3-image-klein-int4-ov", "cpus": os.cpu_count()}
t = time.monotonic()
pipe = mod.OVFlux3KleinPipeline.from_pretrained("rupeshs/flux3-image-klein-int4-ov", device="CPU")
times["load_s"] = round(time.monotonic() - t, 1)
print(f"loaded in {times['load_s']}s on {times['cpus']} CPUs", flush=True)

GIRL = ("Meenu, a 9-year-old Tamil girl with two short braids tied with yellow ribbons, a round face, big dark eyes, "
        "a small black bindi, wearing a teal pavadai skirt with a mustard-yellow blouse and a red cloth school bag")
STYLE = "soft hand-painted animation film style, warm light, clean shapes, gentle colours"
TEMPLE = ("The Shore Temple of Mahabalipuram at sunrise, ancient granite towers against an orange sky, waves washing over "
          "dark rocks in the foreground, mist over the sea, cinematic shot, photorealistic, detailed stone carving, golden rim light")
JOBS = [
    ("1-sheet", dict(prompt=f"Character reference sheet on a plain cream background: {GIRL}. Three full-body views side by "
                            f"side: front view, side view, back view, same girl, same clothes, neutral standing pose. {STYLE}.",
                     width=1024, height=576), None),
    ("2-photo", dict(prompt=TEMPLE, width=576, height=1024), None),
    ("3-shot-beach", dict(prompt=f"{GIRL}, the same girl as in the reference sheet, walking along a beach towards an ancient "
                                 f"stone temple at sunrise, seen from behind and a little to the side, footprints in wet sand. "
                                 f"One girl only, upright picture. {STYLE}.", width=576, height=1024), "1-sheet"),
    ("4-shot-face", dict(prompt=f"Close-up of the face of {GIRL}, the same girl as in the reference sheet, looking up in wonder "
                                f"with her mouth a little open, carved stone wall behind her, soft morning light. "
                                f"One girl only, upright picture. {STYLE}.", width=576, height=1024), "1-sheet"),
    ("5-shot-lamp", dict(prompt=f"{GIRL}, the same girl as in the reference sheet, at night, holding a small brass oil lamp in "
                                f"both hands, its warm glow on her face, dark temple pillars around her, full body. "
                                f"One girl only, upright picture. {STYLE}.", width=576, height=1024), "1-sheet"),
    ("6-photo-large", dict(prompt=TEMPLE, width=768, height=1360), None),
]
made = {}
for i, (name, args, ref) in enumerate(JOBS):
    t = time.monotonic()
    try:
        if ref and ref not in made:
            raise RuntimeError(f"the reference picture {ref} was not made")
        img = pipe(num_inference_steps=4, seed=100 + i, **args, **({"image": made[ref]} if ref else {})).images[0]
        img.save(out / f"{name}.png")
        made[name] = img
        times[name] = {"seconds": round(time.monotonic() - t, 1), "size": list(img.size), "reference": bool(ref),
                       "step_seconds": [round(x, 1) for x in pipe.timings.get("steps", [])]}
    except Exception:
        times[name] = {"seconds": round(time.monotonic() - t, 1), "error": traceback.format_exc()[-1500:]}
    times["peak_ram_gb"] = round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6, 1)
    print(name, json.dumps(times[name])[:700], "| peak RAM GB:", times["peak_ram_gb"], flush=True)
    (out / "times.json").write_text(json.dumps(times, indent=1))
