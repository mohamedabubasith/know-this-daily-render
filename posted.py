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
PLANNED = Path(__file__).resolve().parent / "planned.jsonl"  # every daily plan, posted or not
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


# Subject families: ONE daily video per family, ever. Titles hide the family ("The Desert City That Never Ran Out of
# Water" is Dholavira, "Every Brick Was the Same" is Harappa), so the check reads the whole plan (topic, title, hook,
# points) and every posted or planned video's text and notes. Add a family here whenever the channel covers a new one.
FAMILIES: dict[str, str] = {
    "Indus Valley Civilisation (Harappa, Mohenjo-daro, Dholavira, Lothal)":
        r"\bindus\b|harapp|great bath|mohenjo|dholavira|lothal|rakhigarhi|kalibangan|sindhu civili|saraswati civili|"
        r"சிந்து|ஹரப்ப|மொஹஞ்ச|மொகஞ்ச|தோலாவீர|தோலாவிர|லோத்தல்|லோதல்",
    "Wootz / Damascus steel": r"wootz|damascus steel|damascus blade|crucible steel|வூட்ஸ்|டமாஸ்கஸ்|தமிழ் எஃகு",
    "Delhi Iron Pillar": r"iron pillar|mehrauli|இரும்புத் தூண்",
    "Kallanai (Grand Anicut)": r"kallanai|grand anicut|கல்லணை",
    "Brihadeeswarar / Thanjavur Big Temple": r"brihadee?swar|big temple|tanjore temple|thanjavur temple|தஞ்சை பெரிய|பெரிய கோயில்|80.ton",
    "Mahabalipuram / Seven Pagodas": r"mahabalipuram|mamallapuram|shore temple|seven pagodas|மாமல்லபுர|மகாபலிபுர",
    "Konark Sun Temple wheels": r"konark|கோனார்க்",
    "Jantar Mantar / Samrat Yantra": r"jantar mantar|samrat yantra|ஜந்தர் மந்தர்",
    "Lepakshi hanging pillar": r"lepakshi|hanging pillar|லேபாக்ஷி|தொங்கும் தூண்",
    "Ancient Indian zinc (Zawar)": r"zawar|zinc smelt|ancient zinc|zinc secret",
    "Living root bridges (Meghalaya)": r"root bridge|living bridge|வேர்ப் பால|வளரும் பால",
    "Uthiramerur village election": r"uthiramerur|kudavolai|குடவோலை|உத்திரமேரூர்",
    "Oldest zero (Bakhshali / Gwalior)": r"bakhshali|oldest zero|first zero|zero ever",
    "Kannagi / Silappatikaram": r"kannagi|silappatikaram|கண்ணகி|சிலப்பதிகார",
    "Kailasa temple, Ellora": r"kailasa|ellora|கைலாச",
    "Rudolf Diesel": r"rudolf diesel|diesel vanish|inventor who vanished",
    "Roman concrete / Pantheon": r"roman concrete|self.heal\w* concrete|pantheon|lime clast|ரோமானிய கான்கிரீட்",
    "Antikythera mechanism": r"antikythera|ancient computer|ஆன்டிகைதெரா",
    "Ashoka's polished pillars (Mauryan polish)": r"ashoka.{0,3}s? (?:mirror|polish|pillar)|mauryan polish|அசோகர் தூண்",
    "Chess / Chaturanga": r"\bchess\b|chaturanga|சதுரங்க",
    "Madhava / Kerala school of mathematics": r"madhava|kerala school|sangamagrama|infinite series|மாதவ",
    "Aranmula metal mirror": r"aranmula|metal mirror|ஆரன்முளா",
    "Mysorean rockets / Tipu Sultan": r"mysore\w* rocket|iron rocket|tipu|congreve rocket|srirangapatna|மைசூர் ராக்கெட்|திப்பு",
    "Indigo dye": r"\bindigo\b|indigofera|அவுரி",
    "Inca grass rope bridge (Q'eswachaka)": r"q.?eswachaka|keshwa ?chaca|inca (?:grass |rope )?bridge|grass (?:rope )?bridge|இன்கா",
    "Egyptian blue pigment": r"egyptian blue|cuprorivaite|எகிப்திய நீலம்",
    "Madras chunam (shell-lime plaster)": r"chunam|shell.?lime|seashell (?:wall|plaster)|shell plaster|சுண்ணாம்பு",
}
_FAM = {k: re.compile(v, re.I) for k, v in FAMILIES.items()}


def families(text: str) -> set[str]:
    """The subject families a text names."""
    return {k for k, rx in _FAM.items() if rx.search(text or "")}


def _text(r: dict) -> str:
    return " ".join(str(r.get(k) or "") for k in ("topic", "title", "about"))


def family_repeats(text: str, rows: list[dict] | None = None, titles: list[str] | None = None) -> list[str]:
    """Posted or planned videos in the same subject family as text (a whole plan: topic, title, hook, points)."""
    want = families(text)
    if not want:
        return []
    hits = []
    for r in rows if rows is not None else load() + load(PLANNED):
        same = want & families(_text(r))
        if same:
            hits.append(f"{sorted(same)[0]}: {r.get('title') or r.get('topic', '')} ({r.get('date', '')})")
    hits += [f"{sorted(want & families(t))[0]}: {t}" for t in titles or [] if want & families(t)]
    return list(dict.fromkeys(hits))


def plan_text(plan: dict) -> str:
    """Everything a plan says about its subject, for the family check."""
    parts = [plan.get(k) for k in ("topic", "title_idea", "hook", "angle", "understood", "why", "series")]
    pts = plan.get("points") or []
    parts += [p if isinstance(p, str) else json.dumps(p, ensure_ascii=False) for p in pts]
    return " ".join(str(x) for x in parts if x)


def remember_plan(plan: dict, job: str = "") -> None:
    """Log a daily plan in planned.jsonl (posted, rejected or not): its family is then never planned again."""
    PLANNED.parent.mkdir(parents=True, exist_ok=True)
    row = {"date": datetime.now(IST).strftime("%Y-%m-%d"), "topic": plan.get("topic", ""), "title": plan.get("title_idea", ""),
           "about": " ".join(sorted(families(plan_text(plan)))) or plan_text(plan)[:600], "job": job}
    with PLANNED.open("a") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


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
    """What a topic would repeat: logged and planned videos (topic or title) and live channel titles."""
    hits = []
    for r in rows if rows is not None else load() + load(PLANNED):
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
