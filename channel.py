"""Videos for Abu's other channels (channels/<name>/), made by the same renderer as Know This Daily but with no studio.

  python3 channel.py film CHANNEL JOB_DIR    pick today's story, plan it and write the shot list (JOB_DIR/film.json)
  python3 channel.py done CHANNEL JOB_DIR    the upload details and the quality check, in JOB_DIR/result.json

render.yml runs these when its `channel` input is not "ktd". Map The News (folder worldpulse, its first name): the latest world news, never a story it
already posted (channels/worldpulse/posted.jsonl). Nothing here posts: the upload is a separate n8n step that reads
result.json, and only when the channel's config says "upload": true and the quality check passed.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import posted
from shorts import pipeline as p

ROOT = Path(__file__).resolve().parent / "channels"


def config(name: str) -> dict:
    return json.loads((ROOT / name / "config.json").read_text())


def log_of(name: str) -> Path:
    return ROOT / name / "posted.jsonl"


def pick_story(name: str) -> dict:
    """Today's best story the channel has not posted (by its own news editor rules)."""
    rows = posted.load(log_of(name))
    made = [r.get("topic") or r.get("title", "") for r in rows]
    stories, _ = p.latest_news(made, (ROOT / name / "news.md").read_text())
    for s in stories:
        hits = posted.repeats(s["headline"], rows)
        if not hits:
            return s
        print(f"skip (already posted): {s['headline']} ~ {hits[0]}", flush=True)
    raise p.StepError("every story the editor picked was already posted; try again later")


def film(name: str, job: Path) -> None:
    cfg = config(name)
    job.mkdir(parents=True, exist_ok=True)
    story = pick_story(name)
    src = "\n".join(f"- {x['name']}: {x['title']} ({x['link']})" for x in story["sources"])
    plan, _ = p.claude_json((ROOT / name / "plan.md").read_text(),
                            f"Story: {story['headline']}\n\nSummary:\n{story['summary']}\n\nSources:\n{src}",
                            p.PLAN_SCHEMA, "plan", p.PLAN_MODEL, think=False)
    plan.update(format=cfg["format"], subtitles=cfg["lang"], lang=cfg["lang"], for_kids=False, series="", part=1,
                category="education")
    plan["notes"] = (plan.get("notes", "") + f"\nThis is {cfg['name']}, a neutral English news channel, not Know This "
                     f"Daily. Use only these facts: {story['summary']} Sources: "
                     + "; ".join(x["name"] for x in story["sources"]) + ".").strip()
    f, _ = p.write_film(plan)
    f["lang"] = cfg["lang"]
    (job / "story.json").write_text(json.dumps(story, ensure_ascii=False, indent=1))
    (job / "plan.json").write_text(json.dumps(plan, ensure_ascii=False, indent=1))
    (job / "film.json").write_text(json.dumps(f, ensure_ascii=False, indent=1))
    print(f"{name}: {story['headline']} | {f.get('title')} | {f.get('format')} | {len(f['shots'])} shots", flush=True)


def done(name: str, job: Path) -> dict:
    import brain  # its upload details (meta_of) are the same for every channel
    import qa
    cfg = config(name)
    f = json.loads((job / "film.json").read_text())
    story = json.loads((job / "story.json").read_text())
    meta = brain.meta_of(f)
    sources = "\n".join(f"- {x['name']}: {x['link']}" for x in story["sources"])
    meta["description"] = (meta.get("en_description") or meta["description"]).strip() + (
        f"\n\nSources:\n{sources}\n\nThis video uses AI narration and animated graphics.")
    meta["en_description"] = meta["description"]
    meta["title"] = meta["en_title"]
    meta["category_id"] = cfg["category_id"]
    meta["synthetic"] = True  # YouTube: altered or synthetic content
    try:
        qa.SYSTEM = qa.SYSTEM.replace('"Know This Daily"\n(Tamil narration, facts videos)',
                                      f'"{cfg["name"]}"\n(English narration, neutral world news)')
        verdict = qa.review(job)
    except Exception as e:  # noqa: BLE001 - no verdict: never upload on its own
        verdict = {"verdict": "error", "problems": [f"the quality check could not run: {e}"], "fix": "", "summary": ""}
    result = {"channel": name, "job": job.name, "topic": story["headline"], "meta": meta, "qa": verdict,
              "upload": bool(cfg.get("upload")) and verdict.get("verdict") in ("ok", "minor")}
    (job / "result.json").write_text(json.dumps(result, ensure_ascii=False, indent=1))
    print(json.dumps(result, ensure_ascii=False, indent=1))
    return result


if __name__ == "__main__":
    cmd, name, job = sys.argv[1], sys.argv[2], Path(sys.argv[3]).resolve()
    if cmd == "film":
        film(name, job)
    elif cmd == "done":
        done(name, job)
    else:
        sys.exit(f"unknown command {cmd}")
