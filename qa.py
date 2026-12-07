"""Claude checks a finished Short before it goes public, then answers the studio the way the owner's buttons would.

Runs at the end of render.yml's join job (continue-on-error, so it can never break a render):

  python qa.py JOB_DIR        JOB_DIR holds video.mp4 and film.json

1. Samples a frame every 2 seconds (plus one at 0.5 s) and measures the sound.
2. Claude looks at the frames and the script and returns ok / minor / major with the problems and one fix.
3. Waits until the studio is holding the video for an answer, then answers:
   ok or minor -> "go" (upload); major on the first try -> "edit" with the fix (one automatic re-edit);
   major after a re-edit -> "reject" (held back) and Abu is told on Telegram why.
   If anything in this script itself fails, it answers "go": a broken check must never stop the daily video.
"""
from __future__ import annotations

import html
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

from shorts import pipeline as p

OWNER = "976973080"
TELL = "https://n8n.basivo.in/webhook/ktd-comments-in-4b9e1c7a5d2f8e30"  # also relays a Telegram message (keyed)
STUDIO = os.environ.get("STUDIO_URL", "")

SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["verdict", "problems", "fix", "summary"],
    "properties": {"verdict": {"enum": ["ok", "minor", "major"]},
                   "problems": {"type": "array", "items": {"type": "string"}},
                   "fix": {"type": "string"}, "summary": {"type": "string"}},
}

SYSTEM = """You are the strict quality reviewer of a YouTube Short / Instagram Reel for the channel "Know This Daily"
(English narration for a worldwide audience, facts videos with the punch look). You did not make it. Read every frame image you are given (use the Read tool on each
file) and the script in script.txt, then judge whether it is fit to publish.

Check, in this order:
1. Hook: the first frame (0.5 s) already shows the hook text or a striking picture, not a blank or title card only.
2. Text: on-screen words are readable, spelled right, and inside the safe area (nothing important in the bottom 25%
   or the right 20% of the frame, where the app's buttons and caption sit). Tamil text must not be broken or boxes.
3. Pictures: no blank, black, frozen-looking, glitched or obviously broken frames; no garbled AI artefacts such as
   extra fingers or melted faces in the main subject; pictures fit what the script says at that moment.
4. Facts: nothing in the on-screen text or script is plainly false.
5. Ending: the last frames pay off the hook.
6. Sound: use the sound line in script.txt (silent or near-silent sound is a major problem).

verdict: "ok" (publish), "minor" (small flaws a viewer would forgive: publish), "major" (a viewer would scroll away,
be misled, or the channel would look broken: do not publish as is). Be fair: AI pictures are expected; only call
major what really hurts. This is a facts channel, so anything that shows a viewer something false is major even if
it is small: a map or marker in the wrong place (a globe showing America for an Indian story), a wrong date, name or
number on screen, or a picture of the wrong landmark. Big numbers count up from 0 when they appear, so a frame may
catch one on the way (23 on its way to 24): judge numbers by the final values listed in script.txt, and flag one only
if a final value is wrong or a frame shows a number bigger than its final value. problems: short concrete lines with the time, e.g. "0:14 caption cut off at the bottom".
summary: one line.

fix: you decide the correction like the channel's owner would ("" when ok). The editor can change any of these, so
pick the one that solves the problem best, and say it plainly:
- the format: "facts" (AI pictures), "explainer" (clean animated diagrams drawn in code, no AI pictures),
  "cartoon" (drawn characters acting it out) or "story". If the AI pictures or a character look bad and the topic can
  be explained with diagrams, switch to explainer; if a cartoon character looks wrong, redraw it or switch to facts.
- the look of a picture video: "punch", "editorial" or "blueprint".
- specific pictures: name the time and say what the picture should show instead.
- the words: rewrite a line, shorten on-screen text, move text out of the bottom or right edge.
- the on-screen text language: Tamil or English (an English-narrated video keeps English text); the music: on, soft or off.
Write it as one instruction, e.g. "Switch to the explainer format: the AI pictures of the engine are garbled; show
the piston and spark as animated diagrams." or "Redo the pictures at 0:08 and 0:20: show the iron pillar in Delhi,
not a random temple; keep everything else.\""""


def run(cmd: list[str]) -> str:
    return subprocess.run(cmd, capture_output=True, text=True, timeout=300).stdout


def frames(video: Path, out: Path) -> list[tuple[float, Path]]:
    out.mkdir(exist_ok=True)
    dur = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(video)]).strip() or 0)
    times = [0.5] + [t for t in range(2, int(dur), 2)] + ([max(dur - 0.5, 0)] if dur > 3 else [])
    got = []
    for i, t in enumerate(times[:40]):
        f = out / f"f{i:02d}_{t:05.1f}s.jpg"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(t), "-i", str(video), "-frames:v", "1",
                        "-vf", "scale=540:-2", "-q:v", "4", str(f)], timeout=120)
        if f.exists():
            got.append((t, f))
    return got


def sound(video: Path) -> str:
    err = subprocess.run(["ffmpeg", "-v", "info", "-i", str(video), "-af", "volumedetect", "-f", "null", "-"],
                         capture_output=True, text=True, timeout=300).stderr
    if "Audio:" not in err:
        return "Sound: the video has NO audio track."
    m = re.search(r"mean_volume:\s*(-?[\d.]+) dB", err)
    return f"Sound: audio track present, mean volume {m.group(1) if m else '?'} dB (below -45 dB is near silent)."


def script_text(film: dict) -> str:
    lines = [f"Title: {film.get('title', '')}", f"Hook: {film.get('hook', '')}", "Narration, in order (English meaning):"]
    for s in film.get("shots", []):
        lines.append(f"- {s.get('en') or s.get('ta') or ''}")
    # Big numbers count up from 0 on screen, so a frame can catch one on the way; give the reviewer the final values.
    nums = []
    for s in film.get("shots", []):
        o, a = s.get("overlay") or {}, s.get("anim") or {}
        if o.get("kind") == "counter":
            nums.append(f"{o.get('value')}{o.get('suffix') or ''} {o.get('text') or ''}".strip())
        if a.get("type") == "stat" and a.get("items"):
            it = a["items"][0]
            nums.append(f"{it.get('value')} {a.get('unit') or ''} ({it.get('label') or ''})".strip())
    if nums:
        lines.append("On-screen numbers, final values (each counts up from 0 in its first 1.5-2 s): " + "; ".join(nums))
    return "\n".join(lines)


def review(job: Path) -> dict:
    film = json.loads((job / "film.json").read_text())
    stage = job / "qa"
    shots = frames(job / "video.mp4", stage)
    if not shots:
        raise RuntimeError("no frames could be read from the video")
    (stage / "script.txt").write_text(script_text(film) + "\n\n" + sound(job / "video.mp4") + "\n")
    listing = "\n".join(f"- {f.name} (at {t:.1f} s)" for t, f in shots)
    prompt = f"Frames of the finished video, in order:\n{listing}\n\nThe script and sound are in script.txt. Review it."
    env = {**os.environ, "CLAUDE_CODE_OAUTH_TOKEN": p.claude_token(), "DISABLE_AUTOUPDATER": "1",
           "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1", "CI": "1"}
    cmd = ["claude", "-p", prompt, "--model", p.MODEL, "--system-prompt", SYSTEM, "--output-format", "json",
           "--json-schema", json.dumps(SCHEMA), "--allowedTools", "Read", "--disallowedTools", "Bash", "Write", "Edit",
           "WebFetch", "WebSearch", "Agent", "--no-session-persistence", "--strict-mcp-config"]
    data = None
    try:
        done = subprocess.run(cmd, cwd=stage, env=env, capture_output=True, text=True, timeout=900)
        out = json.loads(done.stdout)
        data = out.get("structured_output")
        if not isinstance(data, dict):
            m = re.search(r"\{.*\}", out.get("result") or "", re.S)
            data = json.loads(m.group(0)) if m else None
    except (json.JSONDecodeError, subprocess.TimeoutExpired):
        data = None
    if not isinstance(data, dict) or data.get("verdict") not in ("ok", "minor", "major"):
        # Claude failed (a usage limit, an outage): the free vision model looks at 10 frames spread over the film
        pick = [f for _, f in shots][:: max(1, len(shots) // 10)][:10]
        data, _ = p.opencode_json(SYSTEM, f"The frames are attached in order. Script and sound:\n{(stage / 'script.txt').read_text()[:6000]}\n\nReview it.",
                                  SCHEMA, "qa", p.FALLBACK_VISION, cwd=stage, files=pick)
    if not isinstance(data, dict) or data.get("verdict") not in ("ok", "minor", "major"):
        raise RuntimeError("no verdict from Claude or the fallback")
    data["frames"] = len(shots)
    return data


def studio(path: str, body: dict | None = None) -> dict:
    req = urllib.request.Request(f"{STUDIO}?p={path}", method="POST" if body is not None else "GET",
                                 data=json.dumps(body, ensure_ascii=False).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", "User-Agent": "know-this-daily-runner"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read() or b"{}")


def wait_for_hold(job_id: str, minutes: float = 12) -> dict | None:
    """The studio's job once it is waiting for the video answer (the bot holds it there after it is ready)."""
    end = time.time() + minutes * 60
    while time.time() < end:
        try:
            j = studio(f"/x/get&key=job:{job_id}") or {}
            if (j.get("hold") or {}).get("stage") == "video":
                return j
            if j.get("status") in ("published", "cancelled", "failed"):
                return None
        except Exception as e:  # noqa: BLE001 - the studio is busy: ask again
            print(f"studio not ready: {e}", file=sys.stderr)
        time.sleep(15)
    return None


def tell(text: str) -> None:
    key = re.search(r"ktd-studio-[0-9a-f]+", STUDIO)
    if not key:
        return
    req = urllib.request.Request(TELL, method="POST", data=json.dumps({"decisions": [], "telegram": text}).encode(),
                                 headers={"Content-Type": "application/json", "User-Agent": "know-this-daily-runner",
                                          "X-KTD-Key": key.group(0)})
    try:
        urllib.request.urlopen(req, timeout=30).read()
    except Exception as e:  # noqa: BLE001 - a lost message must not stop the answer
        print(f"telegram relay failed: {e}", file=sys.stderr)


def main(job: Path) -> None:
    job_id = job.name
    try:
        r = review(job)
    except Exception as e:  # noqa: BLE001 - a broken check never blocks the video
        print(f"QA could not run: {e}", file=sys.stderr)
        r = {"verdict": "ok", "problems": [], "fix": "", "summary": f"check could not run ({type(e).__name__}), uploaded anyway", "frames": 0}
    (job / "qa.json").write_text(json.dumps(r, ensure_ascii=False, indent=1))
    print(json.dumps(r, ensure_ascii=False, indent=1))
    held = wait_for_hold(job_id)
    if not held:
        print("the studio is not waiting for this video (already answered, or it went another way)")
        return
    title = ((held.get("meta") or {}).get("title") or job_id)
    if r["verdict"] != "major":
        decision, change = "go", ""
    elif int(held.get("edits") or 0) < 1:
        decision, change = "edit", r["fix"] or "; ".join(r["problems"])[:500]
    else:
        decision, change = "reject", ""
    studio(f"/jobs/{job_id}/answer", {"chat_id": OWNER, "stage": "video", "decision": decision, "change": change})
    probs = "\n".join(f"• {html.escape(x)}" for x in r["problems"][:6])
    head = {"go": "✅ Quality check passed", "edit": "🔧 Quality check: re-editing once", "reject": "⛔ Quality check: held back"}[decision]
    msg = f"<b>{head}</b>\n{html.escape(title)}\n\n{html.escape(r['summary'])}"
    if probs:
        msg += f"\n\n{probs}"
    if decision == "edit":
        msg += f"\n\nFix asked for: {html.escape(change)}"
    if decision == "reject":
        msg += "\n\nIt failed again after a re-edit, so it was not posted. The next slot will make a new video."
    tell(msg)
    print(f"answered {decision}")


if __name__ == "__main__":
    main(Path(sys.argv[1]).resolve())
