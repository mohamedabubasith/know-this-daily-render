import glob
import json
import math
import os
import re
import subprocess

from PIL import Image, ImageDraw, ImageFont, ImageOps

from ytflow_sdk import BaseNode, NodeError

FPS = 30
SAFE = 0.84  # captions never wider than 84% of the frame


def sh(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode != 0:
        raise RuntimeError(f"{cmd[0]} failed: {p.stderr[-800:]}")
    return p.stdout


def duration(path):
    return float(sh(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).strip())


def font_for(text, size):
    if re.search(r"[\u0B80-\u0BFF]", text):
        pats = ["*NotoSansTamil-Bold*", "*NotoSansTamil*"]
    elif re.search(r"[\u0900-\u097F]", text):
        pats = ["*NotoSansDevanagari-Bold*", "*NotoSansDevanagari*"]
    else:
        pats = ["*DejaVuSans-Bold.ttf", "*NotoSans-Bold.ttf"]
    for pat in pats:
        hits = glob.glob(f"/usr/share/fonts/**/{pat}", recursive=True)
        if hits:
            return ImageFont.truetype(sorted(hits)[0], size)
    return ImageFont.load_default(size)


def wrap(draw, text, font, max_w):
    lines, cur = [], ""
    for word in text.split():
        trial = (cur + " " + word).strip()
        if draw.textlength(trial, font=font) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def caption_png(text, W, H, base_size, path):
    """Draw one caption. Shrinks the font until every line fits inside the safe width."""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    max_w = int(W * SAFE) - 40
    size = base_size
    while True:
        font = font_for(text, size)
        lines = wrap(d, text, font, max_w)
        widest = max(d.textlength(l, font=font) for l in lines)
        if (widest <= max_w and len(lines) <= 3) or size <= 24:
            break
        size -= 4
    if widest > max_w:
        raise NodeError(f"Caption is too long to fit: '{text[:60]}'")
    line_h = int(size * 1.25)
    box_h = line_h * len(lines) + 40
    box_w = int(widest) + 60
    x0 = (W - box_w) // 2
    y0 = int(H * 0.70) - box_h // 2
    d.rounded_rectangle([x0, y0, x0 + box_w, y0 + box_h], radius=24, fill=(0, 0, 0, 150))
    for i, line in enumerate(lines):
        lw = d.textlength(line, font=font)
        d.text(((W - lw) / 2, y0 + 20 + i * line_h), line, font=font, fill="white",
               stroke_width=max(2, size // 16), stroke_fill="black")
    bbox = img.getbbox()
    margin = int(W * (1 - SAFE) / 2) - 10
    if bbox and (bbox[0] < margin or bbox[2] > W - margin or bbox[1] < 0 or bbox[3] > H):
        raise NodeError("Caption would touch the edge of the frame")
    img.save(path)


def chunk_captions(captions, words_per):
    """Split each spoken sentence into short on-screen captions, timed by length."""
    out = []
    for c in captions or []:
        words = c["text"].split()
        groups = [" ".join(words[i:i + words_per]) for i in range(0, len(words), words_per)] or [c["text"]]
        total = sum(len(g) for g in groups) or 1
        t = c["start"]
        for g in groups:
            dur = (c["end"] - c["start"]) * len(g) / total
            out.append({"text": g, "start": t, "end": t + dur})
            t += dur
    return out


class RenderNode(BaseNode):
    def run(self, inputs, config):
        W, H = (int(x) for x in config["size"].split("x"))
        scale = W / 1080 if H > W else H / 1080
        audio = self.ctx.download(inputs["audio"], "voice" + os.path.splitext(inputs["audio"]["key"])[1])
        total = duration(audio) + 0.4
        media = inputs["media"] if isinstance(inputs["media"], list) else [inputs["media"]]
        n = max(1, min(len(media), int(total // float(config["secondsPerPhoto"]))))
        media = media[:n]
        seg_d = total / n
        self.log(f"{total:.1f} s of voice, {n} shots of {seg_d:.1f} s")

        parts = []
        for i, ref in enumerate(media):
            src = self.ctx.download(ref, f"in{i:02d}" + os.path.splitext(ref["key"])[1])
            out = self.ctx.path(f"seg{i:02d}.mp4")
            frames = int(round(seg_d * FPS))
            if ref.get("mime", "").startswith("video"):
                vf = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},fps={FPS},tpad=stop_mode=clone:stop_duration={seg_d}"
                sh(["ffmpeg", "-y", "-v", "error", "-i", src, "-an", "-vf", vf, "-frames:v", str(frames),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", out])
            else:
                big = self.ctx.path(f"big{i:02d}.png")
                ImageOps.fit(Image.open(src).convert("RGB"), (int(W * 1.5), int(H * 1.5)), Image.LANCZOS).save(big)
                zin = i % 2 == 0
                z = f"min(1.0+0.12*on/{frames},1.12)" if zin else f"max(1.12-0.12*on/{frames},1.0)"
                px = "iw/2-(iw/zoom/2)" if i % 3 else f"(iw-iw/zoom)*on/{frames}"
                vf = f"zoompan=z='{z}':x='{px}':y='ih/2-(ih/zoom/2)':d={frames}:s={W}x{H}:fps={FPS}"
                sh(["ffmpeg", "-y", "-v", "error", "-i", big, "-vf", vf, "-frames:v", str(frames),
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", out])
            parts.append(out)
            self.log(f"shot {i + 1}/{n} done")

        lst = self.ctx.path("list.txt")
        open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
        silent = self.ctx.path("silent.mp4")
        sh(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", silent])

        cmd = ["ffmpeg", "-y", "-v", "error", "-i", silent, "-i", audio]
        caps = chunk_captions(inputs.get("captions"), int(config["wordsPerCaption"])) if config.get("showCaptions") in (True, "true", "True", 1) else []
        filt, last = [], "0:v"
        for j, c in enumerate(caps):
            png = self.ctx.path(f"cap{j:03d}.png")
            caption_png(c["text"], W, H, int(float(config["fontSize"]) * scale), png)
            cmd += ["-i", png]
            nxt = f"v{j}"
            filt.append(f"[{last}][{j + 2}:v]overlay=0:0:enable='between(t,{c['start']:.3f},{c['end']:.3f})'[{nxt}]")
            last = nxt
        final = self.ctx.path("video.mp4")
        if filt:
            cmd += ["-filter_complex", ";".join(filt), "-map", f"[{last}]"]
        else:
            cmd += ["-map", "0:v"]
        cmd += ["-map", "1:a", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", final]
        sh(cmd)
        got = duration(final)
        if abs(got - total) > 1.5:
            raise RuntimeError(f"Video is {got:.1f} s but the voice is {total:.1f} s")
        self.log(f"video {got:.1f} s, {os.path.getsize(final) / 1e6:.1f} MB, {len(caps)} captions")
        return {"video": self.ctx.upload(final, "video/mp4", extra={"seconds": round(got, 1)})}
