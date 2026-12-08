"""Every video the channel has posted, kept in posted.jsonl in this repo, so a topic is never made twice.

One JSON line per video: date, topic, title, youtube, instagram, job, how (studio / manual / youtube = seen on the channel).
brain.py reads it before planning (with the channel's live YouTube titles) and refuses a daily plan on a posted topic.

  python3 posted.py add --topic "..." [--title ..] [--youtube URL] [--instagram URL] [--job ID] [--how manual]
  python3 posted.py check "topic words"     prints the posted videos it would repeat; exit 1 if any
  python3 posted.py list                    the log, newest last
  python3 posted.py sync STATS.json         log every channel video in a "KTD stats" result ({youtube: {videos}})
                                            that the log lacks (the studio's own list can miss videos)
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

LOG = Path(__file__).resolve().parent / "posted.jsonl"
IST = timezone(timedelta(hours=5, minutes=30))
WORD = re.compile(r"[\w஀-௿]{2,}")
STOP = set("the and for with that this what about make video videos part next from into how why are was were you your "
           "can will its new one more like is of to in on it an as at be by do my me we or so up shorts short has have had "
           "who did does not all out top down than just only really most ever world facts fact india indian tamil "
           "year old ancient ago".split())  # ages ("4,500-Year-Old") name no subject


def words(text: str) -> set[str]:
    """Topic words, lower case, simple plural cut (hearts = heart), without filler words."""
    out = set()
    for w in WORD.findall(text.lower().replace("'s", "")):
        if w in STOP or w.isdigit():
            continue
        out.add(w[:-1] if len(w) > 3 and w.endswith("s") and not w.endswith("ss") else w)
    return out


def same_subject(a: str, b: str) -> bool:
    """Two topics are the same subject when they share 2+ topic words covering more than half the shorter one."""
    x, y = words(a), words(b)
    common = x & y
    if len(common) >= 2 and len(common) > 0.5 * min(len(x), len(y)):
        return True
    # The subject named before a colon ("Wootz steel: ...") is the topic itself: all its 2+ words in the other = same.
    heads = [words(re.split(r"[:|]| - | — ", t, maxsplit=1)[0]) for t in (a, b) if re.search(r"[:|]| - | — ", t)]
    return any(len(h) >= 2 and h <= common for h in heads)


def load(log: Path | None = None) -> list[dict]:
    log = log or LOG
    if not log.exists():
        return []
    return [json.loads(line) for line in log.read_text().splitlines() if line.strip()]


def video_id(url: str) -> str:
    m = re.search(r"(?:shorts/|v=|youtu\.be/)([\w-]{11})", url or "")
    return m.group(1) if m else ""


def add(entry: dict, log: Path | None = None) -> bool:
    """Append one video; False if its YouTube video is already logged. log: another channel's file (channels/)."""
    log = log or LOG
    rows = load(log)
    vid = video_id(entry.get("youtube", ""))
    if vid and any(video_id(r.get("youtube", "")) == vid for r in rows):
        return False
    entry = {"date": datetime.now(IST).strftime("%Y-%m-%d"), "topic": "", "title": "", "youtube": "", "instagram": "",
             "job": "", "how": "manual", **{k: v for k, v in entry.items() if v}}
    log.parent.mkdir(parents=True, exist_ok=True)
    with log.open("a") as f:
        f.write(json.dumps(entry, ensure_ascii=False) + "\n")
    return True


def repeats(topic: str, rows: list[dict] | None = None, titles: list[str] | None = None) -> list[str]:
    """What a topic would repeat: logged videos (topic or title) and live channel titles."""
    hits = []
    for r in rows if rows is not None else load():
        name = r.get("topic") or r.get("title", "")
        if same_subject(topic, name) or (r.get("title") and same_subject(topic, r["title"])):
            hits.append(f"{name} ({r.get('date', '')})")
    hits += [t for t in titles or [] if same_subject(topic, t)]
    return list(dict.fromkeys(hits))


def from_channel(stats: dict) -> int:
    """Log channel videos (studio stats from YouTube) the log does not have yet. Returns how many were added."""
    n = 0
    for v in (stats or {}).get("videos", []):
        if not v.get("id") or not v.get("title"):
            continue
        date = (v.get("at") or "")[:10] or datetime.now(IST).strftime("%Y-%m-%d")
        n += add({"date": date, "title": v["title"], "youtube": f"https://youtube.com/shorts/{v['id']}", "how": "youtube"})
    return n


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("add")
    for k in ("topic", "title", "youtube", "instagram", "job", "date"):
        a.add_argument(f"--{k}", default="")
    a.add_argument("--how", default="manual")
    c = sub.add_parser("check")
    c.add_argument("topic")
    sub.add_parser("list")
    s = sub.add_parser("sync")
    s.add_argument("stats")
    args = ap.parse_args()
    if args.cmd == "add":
        if not args.topic and not args.title:
            sys.exit("give --topic or --title")
        print("added" if add({k: getattr(args, k) for k in ("topic", "title", "youtube", "instagram", "job", "date", "how")})
              else "already logged")
    elif args.cmd == "check":
        hits = repeats(args.topic)
        print("\n".join(hits) or "new topic")
        sys.exit(1 if hits else 0)
    elif args.cmd == "sync":
        data = json.loads(Path(args.stats).read_text())
        vids = [{**v, "at": v.get("at") or v.get("published", "")} for v in (data.get("youtube") or data).get("videos", [])]
        print(f"added {from_channel({'videos': vids})} channel videos")
    else:
        for r in load():
            print(f"{r['date']}  {r.get('topic') or r.get('title')}  {r.get('youtube', '')}")
