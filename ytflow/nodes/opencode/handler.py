import json
import os
import subprocess

from ytflow_sdk import BaseNode, NodeError, RetryableError

BRIEF = """# Job: make one finished video

{brief}

## Rules
- Final file: out/final.mp4, {size}, H.264 + AAC, 30 fps.
- {style}
- If assets/voice.* exists, it is the narration: the video lasts as long as it, and the voice is the main audio.
- Use the photos and clips in assets/ (credits in assets/credits.json). Do not invent logos or fake footage.
- Captions (if assets/captions.json exists) list each spoken sentence with start and end seconds.
- Tools you can use: ffmpeg, ffprobe, python3 with Pillow and numpy, node, chromium (headless).
- Work only inside this folder. Check the result with ffprobe before you stop.
"""


def ensure_tools(log):
    """The worker image may be a plain base image; add OpenCode and a browser the first time they're needed."""
    import shutil
    if not shutil.which("chromium") and shutil.which("apt-get"):
        log("installing chromium")
        subprocess.run("apt-get update -qq && apt-get install -y -qq --no-install-recommends chromium >/dev/null",
                       shell=True, check=False, timeout=900)
    if not shutil.which("opencode"):
        log("installing OpenCode")
        subprocess.run(["npm", "install", "-g", "--silent", "opencode-ai"], check=True, timeout=900)


class OpenCodeNode(BaseNode):
    def run(self, inputs, config):
        ensure_tools(self.log)
        job = self.ctx.path("job")
        assets = os.path.join(job, "assets")
        os.makedirs(assets, exist_ok=True)
        os.makedirs(os.path.join(job, "out"), exist_ok=True)
        if inputs.get("audio"):
            ext = os.path.splitext(inputs["audio"]["key"])[1]
            self.ctx.download(inputs["audio"], os.path.join("job", "assets", "voice" + ext))
        credits = []
        for i, ref in enumerate(inputs.get("media") or []):
            ext = os.path.splitext(ref["key"])[1]
            name = f"media{i:02d}{ext}"
            self.ctx.download(ref, os.path.join("job", "assets", name))
            credits.append({"file": name, "credit": ref.get("credit", ""), "license": ref.get("license", "")})
        json.dump(credits, open(os.path.join(assets, "credits.json"), "w"), indent=1)
        if inputs.get("captions"):
            json.dump(inputs["captions"], open(os.path.join(assets, "captions.json"), "w"), indent=1)
        open(os.path.join(job, "BRIEF.md"), "w").write(
            BRIEF.format(brief=inputs["brief"], size=config["size"], style=config["style"]))
        json.dump({"$schema": "https://opencode.ai/config.json",
                   "permission": {"edit": "allow", "bash": "allow", "webfetch": "allow"}},
                  open(os.path.join(job, "opencode.json"), "w"))

        limit = int(float(config["maxMinutes"]) * 60)
        self.log(f"OpenCode with {config['model']}, limit {limit // 60} min")
        try:
            p = subprocess.run(["opencode", "run", "-m", config["model"],
                                "Read BRIEF.md in this folder and do exactly what it says. Stop when out/final.mp4 is finished and checked."],
                               cwd=job, capture_output=True, text=True, timeout=limit)
            tail = (p.stdout + p.stderr)[-3000:]
        except subprocess.TimeoutExpired as e:
            tail = str(e.stdout or "")[-2000:]
            self.log("time limit reached")
        for line in tail.splitlines()[-25:]:
            self.log("opencode: " + line[:300])
        final = os.path.join(job, "out", "final.mp4")
        if not os.path.exists(final) or os.path.getsize(final) < 10000:
            raise RetryableError("OpenCode finished without making out/final.mp4")
        probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", final],
                               capture_output=True, text=True)
        try:
            secs = float(probe.stdout.strip())
        except ValueError:
            raise RetryableError("out/final.mp4 is not a readable video")
        ref = self.ctx.upload(final, "video/mp4", name="video.mp4", extra={"seconds": round(secs, 1)})
        return {"video": ref, "notes": tail[-1500:]}
