"""TEMPORARY test, step 1: two front-facing, closed-mouth portraits for the talking test, made on this CPU with
FLUX.3 Image Klein (the same call as klein_cpu_test.py).   python talking_portraits.py FASTSD_SRC OUT_DIR"""
import importlib.util, json, sys, time
from pathlib import Path

src, out = Path(sys.argv[1]), Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
spec = importlib.util.spec_from_file_location("ovklein3", src / "src/backend/openvino/ov_flux3_image_klein_pipeline.py")
mod = importlib.util.module_from_spec(spec)
sys.modules["ovklein3"] = mod
spec.loader.exec_module(mod)
pipe = mod.OVFlux3KleinPipeline.from_pretrained("rupeshs/flux3-image-klein-int4-ov", device="CPU")
JOBS = {
    "cartoon": "Front-facing head-and-shoulders portrait of Meenu, a 9-year-old Tamil girl with two short braids tied with "
               "yellow ribbons, a round face, big dark eyes, a small black bindi, a mustard-yellow blouse. She looks straight "
               "at the camera, head upright, mouth closed, lips together in a gentle smile. Plain cream background. "
               "Soft hand-painted animation film style, warm light, clean shapes.",
    "real": "Photorealistic front-facing head-and-shoulders portrait of an invented Tamil woman teacher in her late twenties, "
            "black hair tied back, a small bindi, a simple teal cotton saree. She looks straight at the camera, head upright, "
            "mouth closed, lips together, calm friendly expression. Soft studio light, plain light grey background, sharp focus.",
}
times = {}
for i, (name, prompt) in enumerate(JOBS.items()):
    t = time.monotonic()
    pipe(prompt, width=768, height=768, num_inference_steps=4, seed=300 + i).images[0].save(out / f"portrait-{name}.png")
    times[name] = round(time.monotonic() - t, 1)
    print("portrait", name, times[name], "s", flush=True)
(out / "portrait-times.json").write_text(json.dumps(times))
