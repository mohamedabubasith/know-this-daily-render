"""The "cartoon" format: Know This Daily lines drawn and animated with the cartoon-shorts engine.

The engine (vendored at .claude/skills/cartoon-shorts, MIT) draws scenes in SVG/HTML, keys every animation to the voice
lines, synthesizes music and sound effects, mixes to -14 LUFS and renders 1080x1920 frames with headless Chrome.
Here the narration is ours (the Tamil voice, or English Kokoro), handed to the engine as "recordings"; Claude writes the
scenes (shorts/cartoon/AUTHOR.md), and the engine does the rest.

    project/                  a cartoon-shorts series folder (engine/ copied in, so a skill update never breaks a film)
      episodes/film/          short.json (lines: say, cap, scene), short.html, scenes.js, rec/line_NN.*, brief.json
      guide/                  the engine's docs and the example episode of the chosen style, for Claude to read
      timing.json             the film's length and each line's voice times (brain.py's captions read them)
      assets/voice.mp3        the finished mix (voice, music, effects), laid over the joined picture
"""
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from shorts import pipeline as p

HERE = Path(__file__).parent
SKILL = HERE.parent / ".claude" / "skills" / "cartoon-shorts"
AUTHOR_MD = HERE / "cartoon" / "AUTHOR.md"
EP = "film"
FPS = 30
TAMIL_FONTS = ("<!--KTD-FONTS-->\n"
               '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@600;800;900&display=block">\n'
               "<style>#cap{font-family:var(--title),'Noto Sans Tamil',sans-serif}.ta{font-family:'Noto Sans Tamil',sans-serif;font-weight:900}</style>\n"
               "<!--/KTD-FONTS-->")
KEEP = ("lead", "gap", "scene_gap", "end_hold", "music_gain", "fx_gain", "amb_gain", "no_whoosh", "score", "sfx", "amb", "cut_lead")
# The animator may write scenes, the page and the sound; the engine, the voice, the brief and the guide stay as they are.
DENY = [f"{t}(./{x})" for t in ("Edit", "Write") for x in ("engine/**", f"episodes/{EP}/rec/**", "guide/**", f"episodes/{EP}/brief.json")]


def ep_dir(project: Path) -> Path:
    return project / "episodes" / EP


def estimates(film: dict) -> list[float]:
    """Line lengths before the voice exists: voice G speaks about 11 Tamil letters a second, Kokoro 14 English ones."""
    if film.get("lang") == "en":
        return [len(s["en"]) / 14 for s in film["shots"]]
    return [len(s["ta"]) / 11 + 0.42 * max(0, len(re.findall(r"[.!?…]", s["ta"])) - 1) for s in film["shots"]]


# ---------------------------------------------------------------- the episode

def setup(film: dict, project: Path) -> Path:
    """The series folder and the episode, once; later calls only refresh the lines (keeping Claude's scene grouping)."""
    style = film.get("cartoon_style") or "comic"
    ep = ep_dir(project)
    if not (ep / "short.html").exists():
        project.mkdir(parents=True, exist_ok=True)
        r = subprocess.run([sys.executable, str(SKILL / "scripts" / "new_episode.py"), str(project), EP, "--voice", "file",
                            "--styles", style], capture_output=True, text=True)
        if r.returncode:
            raise p.StepError("setting up the cartoon failed: " + (r.stdout + r.stderr)[-400:])
        ex = SKILL / "examples" / style
        shutil.copy(ex / "short.html", ep / "short.html")  # the style's working page head (fonts, layers, caption CSS)
        guide = project / "guide"
        (guide / "styles").mkdir(parents=True, exist_ok=True)
        for f in ("engine-api.md", "storytelling.md", "platforms.md"):
            shutil.copy(SKILL / "references" / f, guide / f)
        shutil.copy(SKILL / "references" / "styles" / f"{style}.md", guide / "styles" / f"{style}.md")
        shutil.copytree(ex, guide / "example", dirs_exist_ok=True)
    else:  # always the repo's own engine, whatever an earlier step did
        shutil.copytree(SKILL / "engine", project / "engine", dirs_exist_ok=True)
    old = json.loads((ep / "short.json").read_text()) if (ep / "short.json").exists() else {}
    write_short(film, ep, old)
    fonts_in(film, ep)
    (ep / "brief.json").write_text(json.dumps({
        **(film.get("brief") or {}), "title": film.get("en_title", ""), "cartoon_style": style, "for_kids": bool(film.get("for_kids")),
        "narration_language": film.get("lang") or "ta", "caption_language": film.get("subtitles") or "en",
        "lines": [{"i": i, "ta": s["ta"], "en": s["en"], "mood": s.get("mood", ""), "picture_idea": s.get("picture", "")}
                  for i, s in enumerate(film["shots"])]}, ensure_ascii=False, indent=1))
    return ep


def caption(film: dict, shot: dict) -> str:
    """A line's caption in the subtitle language; the engine shows it a few words at a time."""
    return re.sub(r"\s+", " ", shot["ta"] if film.get("subtitles") == "ta" else shot["en"]).strip()


def write_short(film: dict, ep: Path, old: dict | None = None) -> None:
    """short.json from the film. The animator's choices (scene grouping, pauses, music, effects, cuts) survive a
    rewrite; the narration, captions and voice always come from the film."""
    old = old or {}
    prev = old.get("lines", [])
    if len(prev) != len(film["shots"]):
        prev = []  # the lines changed in number: the animator regroups them
    lines = []
    for i, s in enumerate(film["shots"]):
        keep = prev[i] if prev else {}
        line = {k: keep[k] for k in ("scene", "after", "pause") if k in keep}
        if not re.fullmatch(r"[a-z0-9_]+", str(line.get("scene", ""))):
            line["scene"] = f"s{i}"
        line.update(say=s["en"] if film.get("lang") == "en" else s["ta"], cap=caption(film, s))
        lines.append(line)
    short = {"title": film.get("en_title") or film.get("title", ""), "lang": "ta" if film.get("subtitles") == "ta" else "en",
             "voice": {"engine": "file", "dir": "rec", "tempo": 1.0}, "fallback": {"engine": "file", "dir": "rec", "tempo": 1.0},
             "lead": 0.3, "gap": 0.14, "scene_gap": 0.25, "end_hold": 2.2, "music_gain": 0.28, "fx_gain": 0.45, "amb_gain": 0.3,
             "no_whoosh": [], "score": [["0", "rise", 0.7]], "sfx": [], "amb": []}
    short.update({k: old[k] for k in KEEP if k in old})
    short["lines"] = lines
    (ep / "short.json").write_text(json.dumps(short, ensure_ascii=False, indent=1))


def voice_in(ep: Path, files: list[Path] | None = None, lengths: list[float] | None = None) -> None:
    """The narration as the engine's recordings: the real line files, or (while the voice is still being made) faint
    noise of each line's estimated length, so the animator can time and check frames already. Not silence: the
    engine trims silence off every clip."""
    rec = ep / "rec"
    shutil.rmtree(rec, ignore_errors=True)
    rec.mkdir(parents=True)
    if files:
        for i, src in enumerate(files):
            shutil.copy(src, rec / f"line_{i:02d}{src.suffix}")
        return
    for i, d in enumerate(lengths or []):
        p.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anoisesrc=color=pink:amplitude=0.05:r=24000",
               "-t", f"{max(0.6, d):.2f}", "-ac", "1", str(rec / f"line_{i:02d}.wav")], "placeholder voice")


def fonts_in(film: dict, ep: Path) -> None:
    """Tamil captions and words need Noto Sans Tamil next to the style's fonts (a marked block, always ours)."""
    page = ep / "short.html"
    html = re.sub(r"<!--KTD-FONTS-->.*?<!--/KTD-FONTS-->\n?", "", page.read_text(), flags=re.S)
    if film.get("subtitles") == "ta" or film.get("lang") != "en":
        html = html.replace("</head>", TAMIL_FONTS + "\n</head>", 1)
    page.write_text(html)


# ---------------------------------------------------------------- the engine

def engine(project: Path, *args: str, timeout: int = 1800, env: dict | None = None) -> str:
    """One engine command in the series folder (this Python, so numpy is there)."""
    cmd = [sys.executable, *args[1:]] if args[0] == "python3" else list(args)
    r = subprocess.run(cmd, cwd=project, capture_output=True, text=True, timeout=timeout,
                       env={**os.environ, "PATH": f"{Path(sys.executable).parent}:{os.environ.get('PATH', '')}", **(env or {})})
    if r.returncode:
        raise p.StepError(f"cartoon {' '.join(args[1:4])} failed:\n{(r.stdout + r.stderr)[-1200:]}")
    return r.stdout + r.stderr


def mix(project: Path) -> dict:
    """Voice, timeline, music, effects and mix; returns the engine's timeline (lines with start t and length d)."""
    engine(project, "python3", "engine/audio.py", f"episodes/{EP}")
    return timeline(project)


def timeline(project: Path) -> dict:
    js = (ep_dir(project) / "timeline.js").read_text()
    return json.loads(js[js.index("{"):js.rindex("}") + 1])


def finish(project: Path, tl: dict) -> float:
    """What the later steps read: timing.json (length, each line's voice) and assets/voice.mp3 (the mix)."""
    shots = [{"i": ln["i"], "voiceStart": round(ln["t"], 3), "voiceEnd": round(ln["t"] + ln["d"], 3)} for ln in tl["lines"]]
    frames = math.ceil(tl["total"] * FPS)
    (project / "timing.json").write_text(json.dumps({"duration": round(frames / FPS, 3), "frames": frames, "fps": FPS, "shots": shots}))
    (project / "assets").mkdir(exist_ok=True)
    p.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(ep_dir(project) / "audio" / "mix.wav"), "-c:a", "libmp3lame", "-b:a", "256k",
           str(project / "assets" / "voice.mp3")], "cartoon sound")
    return round(frames / FPS, 3)


def check(project: Path) -> str:
    """Does the episode build: the mix runs, a still renders without page errors. "" when it does."""
    try:
        mix(project)
        out = engine(project, "node", "engine/render.mjs", f"episodes/{EP}", "still", "0.5", timeout=600)
    except p.StepError as e:
        return str(e)
    return out[out.index("page errors:"):][:1200] if "page errors:" in out else ""


def render_frames(project: Path, a: int, b: int, out: Path) -> None:
    """Frames a..b-1, picture only (one stretch of the film; join lays the mix over the whole)."""
    engine(project, "node", "engine/render.mjs", f"episodes/{EP}", "full", str(FPS), timeout=3300,
           env={"FRAMES": f"{a}:{b}", "NOAUDIO": "1", "CRF": "17", "PRESET": "medium", "OUT": str(out.resolve()),
                "WORKERS": os.environ.get("WORKERS", str(max(2, os.cpu_count() or 2)))})


def render(project: Path, out: Path) -> float:
    """The whole film on this machine, with its sound (make_video's single-machine path)."""
    t = json.loads((project / "timing.json").read_text())
    pic = out.with_suffix(".pic.mp4")
    render_frames(project, 0, t["frames"], pic)
    p.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(pic), "-i", str(project / "assets" / "voice.mp3"), "-map", "0:v", "-map", "1:a",
           "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p",
           "-c:a", "aac", "-b:a", "192k", "-t", f"{t['duration']:.3f}", "-movflags", "+faststart", str(out)], "cartoon video")
    pic.unlink()
    return p.probe(out)


# ---------------------------------------------------------------- Claude, the animator

def author(film: dict, project: Path, log=print) -> dict | None:
    """Claude animates the episode (scenes.js, the page look, scene grouping, music and effects), checks its own
    frames and fixes them. Already drawn for these lines and this change: nothing to do. Returns Claude's usage."""
    ep = ep_dir(project)
    change = (film.get("author_change") or "").strip()
    state = hashlib.sha1(json.dumps([[s["en"] for s in film["shots"]], change]).encode()).hexdigest()[:16]
    mark = project / "authored.txt"
    drawn = (ep / "scenes.js").exists() and "KTD-DRAWN" in (ep / "scenes.js").read_text()
    if drawn and mark.exists() and mark.read_text() == state:
        return None
    if not drawn:
        prompt = "Animate this film. Follow your instructions exactly, work through every step, and finish with DONE.md."
    else:
        prompt = ((f"The owner watched this film and asks for this change:\n\"\"\"\n{change}\n\"\"\"\n\n" if change else "")
                  + f"episodes/{EP}/short.json and brief.json are current (the lines may have changed). Update the scenes so the "
                    "film matches them" + (" and does what the owner asks" if change else "") + "; keep what does not need to "
                    "change. Then mix, check the sheet and stills, fix, and rewrite DONE.md.")
    log("cartoon: animating")
    usage = [claude(project, prompt)]
    for attempt in range(3):
        setup(film, project)  # narration, captions, voice and fonts back to the film's, whatever was edited
        err = check(project)
        if not err:
            break
        if attempt == 2:
            raise p.StepError("the cartoon still has errors:\n" + err[-700:])
        log("cartoon: fixing errors")
        usage.append(claude(project, "The engine reports these errors. Fix them in scenes.js or the page, then run the mix "
                            "and a still again until they are gone:\n\n" + err[-2000:]))
    mark.write_text(state)
    return {"step": "cartoon", "model": p.AUTHOR_MODEL, "cost_usd": round(sum(u["cost_usd"] for u in usage), 4),
            **{k: sum(u[k] for u in usage) for k in ("input_tokens", "output_tokens", "cache_read_tokens", "cache_write_tokens", "seconds")}}


def claude(project: Path, prompt: str) -> dict:
    env = {**os.environ, "CLAUDE_CODE_OAUTH_TOKEN": p.claude_token(), "DISABLE_AUTOUPDATER": "1",
           "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1", "CI": "1",
           "PATH": f"{Path(sys.executable).parent}:{os.environ.get('PATH', '')}"}  # python3 = this venv (numpy)
    cmd = ["claude", "-p", prompt, "--model", p.AUTHOR_MODEL, "--append-system-prompt", AUTHOR_MD.read_text(),
           "--output-format", "json", "--permission-mode", "acceptEdits", "--no-session-persistence", "--strict-mcp-config",
           "--allowedTools", "Read", "Write", "Edit", "Glob", "Grep", "Bash(python3 engine/audio.py:*)", "Bash(node engine/render.mjs:*)",
           "--disallowedTools", *DENY, "WebFetch", "WebSearch", "Agent"]
    with tempfile.TemporaryFile("w+") as so, tempfile.TemporaryFile("w+") as se:
        proc = subprocess.Popen(cmd, cwd=project, env=env, stdout=so, stderr=se, text=True)
        end = time.monotonic() + p.AUTHOR_MINUTES * 60
        while proc.poll() is None:
            if p.should_stop():
                proc.kill()
                raise p.Cancelled("cancelled")
            if time.monotonic() > end:
                proc.kill()
                raise p.StepError(f"animating the cartoon took more than {p.AUTHOR_MINUTES} minutes")
            time.sleep(3)
        so.seek(0), se.seek(0)
        stdout, stderr = so.read(), se.read()
    try:
        out = json.loads(stdout)
    except json.JSONDecodeError:
        raise p.StepError(f"Claude (cartoon) failed: {(stderr or stdout)[-400:]}")
    if out.get("is_error"):
        raise p.StepError(f"Claude (cartoon) failed: {str(out.get('result'))[:400]}")
    u = out.get("usage") or {}
    return {"cost_usd": out.get("total_cost_usd") or 0, "input_tokens": u.get("input_tokens", 0), "output_tokens": u.get("output_tokens", 0),
            "cache_read_tokens": u.get("cache_read_input_tokens", 0), "cache_write_tokens": u.get("cache_creation_input_tokens", 0),
            "seconds": round((out.get("duration_ms") or 0) / 1000, 1)}


# ---------------------------------------------------------------- the steps

def draft(film: dict, project: Path, log=print) -> dict | None:
    """While the voice is made: animate to estimated line lengths (draw stage)."""
    ep = setup(film, project)
    voice_in(ep, lengths=estimates(film))
    return author(film, project, log)


def build(film: dict, work: Path, project: Path, log=print) -> tuple[float, dict | None]:
    """With the finished voice (work/line-N.mp3): animate if not done yet, mix, and write timing.json and the sound.
    Returns the film's length and Claude's usage."""
    ep = setup(film, project)
    voice_in(ep, files=[work / f"line-{i}.mp3" for i in range(len(film["shots"]))])
    usage = author(film, project, log)
    err = check(project)  # the real voice can move things; it must still build
    if err:
        raise p.StepError("the cartoon has errors with the real voice:\n" + err[-700:])
    return finish(project, timeline(project)), usage


def stretch(project: Path, k: int, n: int) -> tuple[int, int]:
    frames = json.loads((project / "timing.json").read_text())["frames"]
    return k * frames // n, (k + 1) * frames // n
