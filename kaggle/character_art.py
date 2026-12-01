# Kaggle GPU script: draw character art in a reference style with Qwen-Image-Edit-2511 (Apache-2.0).
#
# Runs on one Kaggle T4 (16 GB): first the Qwen2.5-VL text encoder (8-bit) reads every prompt and is freed, then the
# 4-bit GGUF transformer + VAE draw with the Lightning LoRA (4 steps). Prompts come from JOBS below (filled in by
# push_kaggle.py); STYLE_REF_B64 is the style reference image. Outputs: /kaggle/working/<name>.png + report.json.
import base64, io, json, os, subprocess, sys, time, traceback

T0 = time.time()
LOG = []
def log(*a):
    m = f"[{time.time() - T0:7.1f}s] " + " ".join(str(x) for x in a)
    print(m, flush=True); LOG.append(m)

def sh(cmd):
    log("$", cmd); r = subprocess.run(cmd, shell=True, capture_output=True, text=True)
    if r.returncode: log(r.stdout[-2000:], r.stderr[-3000:])
    return r.returncode

sh(f"{sys.executable} -m pip install -q -U git+https://github.com/huggingface/diffusers gguf bitsandbytes accelerate peft 'transformers>=4.51'")

import torch
from PIL import Image
OUT = "/kaggle/working"
REPORT = {"ok": False, "images": [], "log": LOG}

JOBS = __JOBS__            # [{"name": "...", "prompt": "...", "seed": 1, "size": [w, h]}]
STYLE_REF_B64 = "__STYLE__"

def save_report():
    json.dump(REPORT, open(f"{OUT}/report.json", "w"), indent=1)

try:
    log("gpus:", torch.cuda.device_count(), [torch.cuda.get_device_name(i) for i in range(torch.cuda.device_count())])
    from diffusers import QwenImageEditPlusPipeline, QwenImageTransformer2DModel, GGUFQuantizationConfig
    from transformers import Qwen2_5_VLForConditionalGeneration, BitsAndBytesConfig
    import gc, numpy as np
    BASE = "Qwen/Qwen-Image-Edit-2511"
    DT = torch.float16   # T4 has no fast bf16
    style = Image.open(io.BytesIO(base64.b64decode(STYLE_REF_B64))).convert("RGB")
    refs = {j["name"]: [style] + [Image.open(io.BytesIO(base64.b64decode(x))).convert("RGB") for x in j.get("extra_refs", [])] for j in JOBS}
    # phase 1: the text encoder reads every prompt (with its reference images), then is freed
    te = Qwen2_5_VLForConditionalGeneration.from_pretrained(BASE, subfolder="text_encoder", torch_dtype=DT,
        quantization_config=BitsAndBytesConfig(load_in_8bit=True), device_map={"": 0})
    enc = QwenImageEditPlusPipeline.from_pretrained(BASE, transformer=None, vae=None, text_encoder=te, torch_dtype=DT)
    log("text encoder loaded")
    embeds = {}
    for j in JOBS:
        with torch.inference_mode():
            pe, pm = enc.encode_prompt(prompt=j["prompt"], image=refs[j["name"]], device="cuda:0")
        embeds[j["name"]] = (pe.cpu(), pm.cpu())
    del enc, te; gc.collect(); torch.cuda.empty_cache()
    log("prompts encoded, text encoder freed")
    # phase 2: 4-bit GGUF transformer + VAE draw the images
    tr = QwenImageTransformer2DModel.from_single_file(
        "https://huggingface.co/unsloth/Qwen-Image-Edit-2511-GGUF/blob/main/qwen-image-edit-2511-Q4_K_M.gguf",
        quantization_config=GGUFQuantizationConfig(compute_dtype=DT), torch_dtype=DT, config=BASE, subfolder="transformer")
    pipe = QwenImageEditPlusPipeline.from_pretrained(BASE, transformer=tr, text_encoder=None, torch_dtype=DT)
    log("transformer loaded")
    try:
        pipe.load_lora_weights("lightx2v/Qwen-Image-Edit-2511-Lightning", weight_name="Qwen-Image-Edit-2511-Lightning-4steps-V1.0-bf16.safetensors")
        STEPS = 4
        log("lightning lora loaded: 4 steps")
    except Exception as e:
        STEPS = 24
        log("lora failed, using", STEPS, "steps:", repr(e)[:300])
    pipe.to("cuda:0")
    for j in JOBS:
        t = time.time()
        pe, pm = (x.to("cuda:0") for x in embeds[j["name"]])
        w, h = j.get("size", [768, 960])
        with torch.inference_mode():
            img = pipe(image=refs[j["name"]], prompt_embeds=pe, prompt_embeds_mask=pm, num_inference_steps=STEPS, true_cfg_scale=1.0,
                       guidance_scale=1.0, width=w, height=h, generator=torch.Generator("cuda:0").manual_seed(j.get("seed", 1))).images[0]
        a = np.asarray(img).astype("float32")
        bad = (not np.isfinite(a).all()) or a.std() < 2
        p = f"{OUT}/{j['name']}.png"; img.save(p)
        REPORT["images"].append({"name": j["name"], "seconds": round(time.time() - t, 1), "flat_or_black": bool(bad)})
        log("saved", p, f"{time.time() - t:.0f}s", "BLACK/FLAT!" if bad else "")
        save_report()
    REPORT["ok"] = True
except Exception:
    log("ERROR", traceback.format_exc()[-4000:])
finally:
    REPORT["total_seconds"] = round(time.time() - T0, 1)
    save_report()
