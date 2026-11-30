"""TEMPORARY (remove after the owner picks a voice): the same three Tamil sentences in every Tamil-trained voice of
Maya 2 Native, so the owner can choose by ear.   python voice_samples.py MAYA_SRC OUT_DIR [VOICE ...]
Same engine and settings as kayal_voice.py; only the voice name changes."""
import os, sys, time
from pathlib import Path

src, out = Path(sys.argv[1]), Path(sys.argv[2])
VOICES = ["Kayal", "Ahana", "Vaidehi", "Malini", "Charvi", "Jahnavi", "Anirban", "Nakul", "Vasant", "Siddhant", "Satvik"]
VOICES = sys.argv[3:] or VOICES  # one machine per voice is much faster than one machine for all
LINES = ["மகாபலிபுரத்தில் ஏழு கோயில்கள் இருந்ததாக பழைய மாலுமிகள் சொன்னார்கள்.",
         "ஆனால் இன்று, கடற்கரையில் ஒரே ஒரு கோயில் மட்டுமே நிற்கிறது.",
         "மற்ற ஆறு கோயில்கள் எங்கே போயின? அந்த ரகசியத்தை கடல் இன்னும் சொல்லவில்லை."]

import numpy as np, soundfile as sf, torch
for p in (src, src / "scripts"):
    sys.path.insert(0, str(p))
from maya3 import hub
from maya3.prompt import load_named_voices, VoiceRegistry, DEFAULT_BUILDER, MODES
from maya3.text import normalise_text
from tts.data.packing_v2 import PackerV2
from tts.model.load_s3 import load_model_for_eval
from transformers import MimiModel
import s2_serve_controls as S

torch.set_num_threads(os.cpu_count() or 4)
dev, dt = "cpu", torch.float32
r = hub.resolve("maya-research/maya2-native", include_model_config=True)
model, _ = load_model_for_eval(r["ckpt"], device=dev, dtype=dt, config=r.get("model_config"), amortize_frac=1.0,
                               cfg={"model": {"backbone": r["backbone_dir"], "attn": "sdpa"}, "data": {"max_tokens": 8192}},
                               require_anchor=True, verbose=False)
model.eval(); model.depth.float()
mimi = MimiModel.from_pretrained(r["mimi_dir"]).eval()
packer = PackerV2(model.backbone.tokenizer, model.backbone.token_ids, max_tokens=8192)
prior = S.load_prior(str(src / "configs/text_frames_prior.json"))
reg = VoiceRegistry(); load_named_voices(reg, r["voices_json"])
out.mkdir(parents=True, exist_ok=True)
gap = np.zeros(int(0.35 * 24000), np.float32)
for name in VOICES:
    t = time.monotonic()
    v = reg.get(name)
    use_icl, use_mem = MODES[v.mode]
    refs = np.asarray(v.ecapa, np.float32).reshape(1, 192) if v.ecapa is not None else np.zeros((1, 192), np.float32)
    parts = []
    with torch.inference_mode():
        mem = model.depth.spk_memory(torch.as_tensor(refs)[None], "ecapa", null_mask=torch.tensor([not use_mem]))
        for i, line in enumerate(LINES):
            text = normalise_text(line, "ta")
            prompt, _ = S.prompt_from_example((v.builder or DEFAULT_BUILDER).example(packer, v, text, "ta"), model, dev, dt, 32)
            ef, er = S.expected_frames(prior, "ta", len(text))
            sess = S.ServeSession(model, mem, torch.ones(1, 1, dtype=torch.bool), q_serve=32, temp=0.7, top_k=64, device=dev)
            torch.manual_seed(1000 + i)
            codes, reason, _ = sess.speak(prompt.to(dt), cap=int(2.0 * (ef + er) + 40), stop="controlled", min_frames=max(4, int(0.5 * ef)))
            parts += [mimi.decode(codes[None].long())[0][0, 0].float().numpy(), gap]
    w = np.concatenate(parts)
    sf.write(str(out / f"{name}.wav"), np.clip(w, -1, 1), 24000, subtype="PCM_16")
    print(f"{name}: {len(w) / 24000:.1f}s of speech in {time.monotonic() - t:.0f}s", flush=True)
