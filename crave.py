"""Cheese Pull Club (folder channels/cravelab, first called Crave Lab): get a food clip Abu made in an AI video tool ready for YouTube. Nothing here posts.

  python3 crave.py VIDEO JOB_DIR

Claude looks at frames of the clip: where the AI tool's corner logo is, what the food is, and the upload details in
Cheese Pull Club's style (channels/cravelab/style.md). ffmpeg covers the logo (delogo) and upscales a clip under full HD to 1080 px on its short side
(lanczos + light sharpen). Writes JOB_DIR/video.mp4 (cleaned),
JOB_DIR/check.jpg (the logo corner before and after) and JOB_DIR/result.json in the same shape channel.py writes, so
the n8n bot that uploads Map The News can upload this too. Abu sees the clip and the details, and taps Upload himself.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from shorts import pipeline as p

ROOT = Path(__file__).resolve().parent
SCHEMA = {
    "type": "object", "additionalProperties": False,
    "required": ["food", "title", "description", "tags", "logo"],
    "properties": {
        "food": {"type": "string"},
        "title": {"type": "string"},
        "description": {"type": "string"},
        "tags": {"type": "array", "items": {"type": "string"}},
        "logo": {"type": "object", "additionalProperties": False, "required": ["found", "corner", "x", "y", "w", "h"],
                 "properties": {"found": {"type": "boolean"}, "corner": {"type": "string"},
                                "x": {"type": "integer"}, "y": {"type": "integer"}, "w": {"type": "integer"}, "h": {"type": "integer"}}},
    },
}
CORNERS = {"top-left": (0, 0), "top-right": (1, 0), "bottom-left": (0, 1), "bottom-right": (1, 1)}
CW, CH = 0.34, 0.2  # each corner crop: share of the width and height
GRID = 20  # grid spacing in video pixels on the corner crops


def run(*cmd: str) -> str:
    return subprocess.run(cmd, check=True, capture_output=True, text=True).stdout


def size(video: Path) -> tuple[int, int, float]:
    w, h, d = run("ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration",
                  "-of", "csv=p=0:s=,", str(video)).replace("\n", ",").strip(",").split(",")[:3]
    return int(w), int(h), float(d)


def corner_box(name: str, w: int, h: int) -> tuple[int, int, int, int]:
    cx, cy = CORNERS[name]
    bw, bh = int(w * CW), int(h * CH)
    return (w - bw) * cx, (h - bh) * cy, bw, bh


def look(video: Path, stage: Path) -> tuple[dict, dict]:
    """Frames and gridded corner crops for Claude; its answer."""
    w, h, d = size(video)
    for i, t in enumerate((0.15, 0.5, 0.85)):
        run("ffmpeg", "-v", "error", "-y", "-ss", f"{d * t:.2f}", "-i", str(video), "-frames:v", "1",
            "-vf", "scale=540:-2", str(stage / f"frame-{i + 1}.jpg"))
    for name in CORNERS:
        x, y, bw, bh = corner_box(name, w, h)
        # grid lines every GRID video pixels, counted from the crop's own top-left corner
        run("ffmpeg", "-v", "error", "-y", "-ss", f"{d * 0.5:.2f}", "-i", str(video), "-frames:v", "1", "-vf",
            f"crop={bw}:{bh}:{x}:{y},drawgrid=w={GRID}:h={GRID}:t=1:c=red@0.35,scale=iw*2:ih*2:flags=neighbor",
            str(stage / f"corner-{name}.png"))
    style = (ROOT / "channels/cravelab/style.md").read_text()
    crops = "\n".join(f"- corner-{n}.png: video pixels x {corner_box(n, w, h)[0]} to {sum(corner_box(n, w, h)[0::2])}, "
                      f"y {corner_box(n, w, h)[1]} to {sum(corner_box(n, w, h)[1::2])}" for n in CORNERS)
    prompt = (f"The clip is {w}x{h} pixels, {d:.1f} s. Read frame-1.jpg, frame-2.jpg and frame-3.jpg (the clip at "
              f"15, 50 and 85 percent, shown smaller) and the four corner crops, each shown at 2x with a red grid line "
              f"every {GRID} video pixels from the crop's own top-left:\n{crops}\n\n"
              "1. logo: the AI video tool's watermark or logo (a small mark or word, usually in one corner, the same "
              "in every frame). Give its box in VIDEO pixels (x, y from the video's top-left, w, h), tight around the "
              "mark; count the grid lines to place it. found=false if there is none.\n"
              "2. food, title, description, tags: as the style guide says.")
    system = ("You prepare short food videos for the YouTube channel Cheese Pull Club. You only look and answer; the clip is "
              "made by an AI video tool and will be labelled as AI-made.\n\nStyle guide:\n" + style)
    env = {**os.environ, "CLAUDE_CODE_OAUTH_TOKEN": p.claude_token(), "DISABLE_AUTOUPDATER": "1",
           "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1", "CI": "1"}
    cmd = ["claude", "-p", prompt, "--model", p.MODEL, "--system-prompt", system, "--output-format", "json",
           "--json-schema", json.dumps(SCHEMA), "--allowedTools", "Read", "--disallowedTools", "Bash", "Write", "Edit",
           "WebFetch", "WebSearch", "Agent", "--no-session-persistence", "--strict-mcp-config"]
    for _ in range(2):
        done = subprocess.run(cmd, cwd=stage, env=env, capture_output=True, text=True, timeout=600)
        try:
            out = json.loads(done.stdout)
        except json.JSONDecodeError:
            continue
        data = out.get("structured_output")
        if not isinstance(data, dict):
            m = re.search(r"\{.*\}", out.get("result") or "", re.S)
            data = json.loads(m.group(0)) if m else None
        if isinstance(data, dict):
            return data, {"w": w, "h": h, "d": d}
    raise p.StepError("Claude did not answer about the clip")


def upscale(w: int, h: int) -> tuple[str, str]:
    """ffmpeg filters that bring the clip up to full HD (1080 on its short side) with a light sharpen; empty when it
    is already that big. Returns (filters, what was done)."""
    short = min(w, h)
    if short >= 1080:
        return "", ""
    tw, th = (1080, -2) if w <= h else (-2, 1080)
    return (f"scale={tw}:{th}:flags=lanczos,unsharp=5:5:0.6:5:5:0.0",
            f"upscaled from {w}x{h} to full HD (1080 px on the short side) and lightly sharpened")


def clean(video: Path, job: Path, logo: dict, dims: dict) -> str:
    """Cover the logo and upscale to full HD. Returns what was done, for Abu."""
    out = job / "video.mp4"
    w, h = dims["w"], dims["h"]
    filters, notes = [], []
    found = bool(logo.get("found")) and logo.get("w", 0) > 0 and logo.get("h", 0) > 0
    if found:
        pad = 6
        x, y = max(1, logo["x"] - pad), max(1, logo["y"] - pad)
        bw, bh = min(logo["w"] + 2 * pad, w - x - 1), min(logo["h"] + 2 * pad, h - y - 1)
        if bw * bh > 0.06 * w * h:
            raise p.StepError(f"the logo box Claude gave is too big to cover ({bw}x{bh}); send the clip again")
        filters.append(f"delogo=x={x}:y={y}:w={bw}:h={bh}")  # before scaling: the box is in the clip's own pixels
        name = logo.get("corner") if logo.get("corner") in CORNERS else "bottom-right"
        notes.append(f"AI logo covered at {name} (x {x}, y {y}, {bw}x{bh} px)")
    else:
        notes.append("no AI logo found")
    up, up_note = upscale(w, h)
    if up:
        filters.append(up)
        notes.append(up_note)
    rate = max(2.5, min(6.0, 80 / max(dims["d"], 1)))  # Mbit/s
    if not filters:
        run("ffmpeg", "-v", "error", "-y", "-i", str(video), "-c", "copy", "-movflags", "+faststart", str(out))
        return "; ".join(notes + ["the clip is unchanged"])
    run("ffmpeg", "-v", "error", "-y", "-i", str(video), "-vf", ",".join(filters),
        # capped bitrate: n8n ran out of memory on a 17 MB upload (reports/2026-12-04-videos.md), so keep it ~10 MB at most
        "-c:v", "libx264", "-crf", "18", "-maxrate", f"{rate:.1f}M", "-bufsize", f"{2 * rate:.1f}M", "-preset", "slow",
        "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-movflags", "+faststart", str(out))
    if found:  # before and after of that corner, for a look (the cleaned clip scaled back to the original size)
        cx, cy, cw, chh = corner_box(name, w, h)
        t = f"{dims['d'] * 0.5:.2f}"
        run("ffmpeg", "-v", "error", "-y", "-ss", t, "-i", str(video), "-ss", t, "-i", str(out), "-frames:v", "1",
            "-filter_complex", f"[0]crop={cw}:{chh}:{cx}:{cy}[a];[1]scale={w}:{h},crop={cw}:{chh}:{cx}:{cy}[b];"
            "[a][b]hstack,scale=-2:360", str(job / "check.jpg"))
    return "; ".join(notes)


def main(video: Path, job: Path) -> dict:
    job.mkdir(parents=True, exist_ok=True)
    cfg = json.loads((ROOT / "channels/cravelab/config.json").read_text())
    with tempfile.TemporaryDirectory(prefix="crave-") as tmp:
        ans, dims = look(video, Path(tmp))
    note = clean(video, job, ans["logo"], dims)
    desc = ans["description"].strip()
    if "made with ai" not in desc.lower():
        desc += "\n\nMade with AI."
    meta = {"title": ans["title"].strip()[:100], "description": desc[:4900], "tags": ans["tags"][:20],
            "category_id": cfg["category_id"], "synthetic": True, "lang": "en"}
    result = {"channel": "cravelab", "job": job.name, "topic": ans["food"], "meta": meta,
              "qa": {"verdict": "ok", "summary": note, "problems": []}, "upload": False}
    (job / "result.json").write_text(json.dumps(result, ensure_ascii=False, indent=1))
    print(json.dumps(result, ensure_ascii=False, indent=1))
    return result


if __name__ == "__main__":
    main(Path(sys.argv[1]), Path(sys.argv[2]))
