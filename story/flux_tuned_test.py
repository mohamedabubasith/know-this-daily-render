"""TEMPORARY (remove after the owner has seen the result): FLUX.2-klein speed settings, timed on one GitHub CPU.

  python -I story/flux_tuned_test.py FASTSD_SRC IN_DIR OUT_DIR

IN_DIR holds the test story's film.json and its two cast references (cast-*.png) from the real render run.
A: as the pipeline draws now (two full references, 576x1024). B: one group reference of both characters at half size,
576x1024. C: the group reference at half size, 448x800. D: two half-size references, 448x800. Prints the times and
each picture as a small JPEG in base64 between markers (the artifact store is not reachable from where it is judged).
"""
import base64, importlib.util, io, json, sys, time, traceback
from pathlib import Path

src, inp, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
spec = importlib.util.spec_from_file_location("ovklein", src / "src/backend/openvino/ov_flux2klein_pipeline.py")
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
import torch
from PIL import Image

film = json.loads((inp / "film.json").read_text())
cast = film["cast"]
style = film.get("style", "")
refs = sorted(inp.glob("cast-*.png"))
print("cast:", [c["name"] for c in cast], "refs:", [r.name for r in refs], flush=True)


def ref_of(c):  # the pipeline's file name for a character's reference
    import hashlib
    return inp / f"cast-{hashlib.sha1(f'{c['name']}|{c['look']}|{style}'.encode()).hexdigest()[:12]}.png"


def prompt_of(s):
    who = [c for c in cast if c["name"] in (s.get("cast") or [])]
    looks = " ".join(f"{c['name']}: {c['look']}." for c in who)
    same = " The same characters as in the reference pictures." if who else ""
    return f"{s['image']}. {looks}{same} {style}. Upright picture, no text, no watermark", who


two = [s for s in film["shots"] if len(s.get("cast") or []) >= 2 and s.get("kind") == "photo"][:2]
one = [s for s in film["shots"] if len(s.get("cast") or []) == 1 and s.get("kind") == "photo"][:1]
t = time.monotonic()
pipe = mod.OVFlux2KleinPipeline.from_pretrained("rupeshs/flux2-klein-4b-int4-ov", ov_config={"CACHE_DIR": ""}, device="CPU")
times = {"load_s": round(time.monotonic() - t, 1)}
print("loaded", times, flush=True)


def draw(name, prompt, ref_imgs, w, h, seed):
    t = time.monotonic()
    try:
        img = pipe(prompt=prompt, width=w, height=h, num_inference_steps=4, guidance_scale=1.0, num_images_per_prompt=1,
                   generator=torch.Generator().manual_seed(seed), **({"image": ref_imgs} if ref_imgs else {})).images[0]
        img.save(out / f"{name}.png")
        times[name] = {"s": round(time.monotonic() - t, 1), "size": list(img.size), "refs": [list(r.size) for r in ref_imgs]}
    except Exception:
        times[name] = {"s": round(time.monotonic() - t, 1), "error": traceback.format_exc()[-600:]}
    print(name, json.dumps(times[name])[:300], flush=True)
    (out / "times.json").write_text(json.dumps(times, indent=1))


full = {c["name"]: Image.open(ref_of(c)).convert("RGB") for c in cast if ref_of(c).exists()}
half = {k: v.resize((288, 512), Image.LANCZOS) for k, v in full.items()}
# the group reference: every cast member together, drawn once (no reference), kept at half size
names = " and ".join(c["name"] for c in cast)
looks = " ".join(f"{c['name']}: {c['look']}." for c in cast)
draw("group-ref", f"Character reference on a plain cream background: {names} standing side by side, full body, front view, "
                  f"the whole figures from head to feet. {looks} Upright picture. {style}", [], 576, 1024, 7)
group = Image.open(out / "group-ref.png").convert("RGB").resize((288, 512), Image.LANCZOS) if (out / "group-ref.png").exists() else None

for i, s in enumerate(two):
    p, who = prompt_of(s)
    seed = 1000 + film["shots"].index(s) * 97
    if i == 0:
        draw(f"A-two-{i}", p, [full[c["name"]] for c in who], 576, 1024, seed)
    if group:
        draw(f"B-two-{i}", p, [group], 576, 1024, seed)
        draw(f"C-two-{i}", p, [group], 448, 800, seed)
    draw(f"D-two-{i}", p, [half[c["name"]] for c in who], 448, 800, seed)
for i, s in enumerate(one):
    p, who = prompt_of(s)
    draw(f"D-one-{i}", p, [half[c["name"]] for c in who], 448, 800, 1000 + film["shots"].index(s) * 97)

print("TIMES " + json.dumps(times), flush=True)
for f in sorted(out.glob("*.png")):
    im = Image.open(f).convert("RGB")
    im.thumbnail((360, 640))
    b = io.BytesIO()
    im.save(b, "JPEG", quality=80)
    print(f"IMG {f.stem} {base64.b64encode(b.getvalue()).decode()}", flush=True)
for r in refs:
    im = Image.open(r).convert("RGB")
    im.thumbnail((360, 640))
    b = io.BytesIO()
    im.save(b, "JPEG", quality=80)
    print(f"IMG ref-{r.stem} {base64.b64encode(b.getvalue()).decode()}", flush=True)
