"""Claude answers new comments on Know This Daily, minutes after they arrive.

The n8n workflow "KTD comments: watch" checks YouTube and Instagram every 5 minutes. When it finds new comments it
starts .github/workflows/comments.yml with them (base64 JSON in COMMENTS_B64). This script asks Claude what to do with
each one, sends the decisions back to n8n (which posts the replies and tells Abu on Telegram) and writes the report to
reports/<date>-comments.md, which the workflow commits.

  python comments.py            reads COMMENTS_B64 and STUDIO_URL from the environment
"""
from __future__ import annotations

import base64
import html
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

from shorts import pipeline as p

RECEIVE = "https://n8n.basivo.in/webhook/ktd-comments-in-4b9e1c7a5d2f8e30"
IST = timezone(timedelta(hours=5, minutes=30))

SYSTEM = """You answer comments for the channel "Know This Daily" (YouTube @TheKnowThisDaily, Instagram
@theknowthisdaily): short Tamil-narrated facts videos about history, science, engines and technology. You run the
channel for its owner and the goal is a loyal, growing audience.

For every comment choose one action:
- "reply": praise, thanks, simple questions, topic requests, friendly remarks. Write the reply in the commenter's
  language (Tamil script if they wrote Tamil, English if English, Tanglish if Tanglish). One or two short sentences,
  warm and natural, no hashtags, no links, at most one emoji, never the same wording twice. Answer a factual question
  only with facts you are sure of; if unsure, say the team will check. For a topic request, thank them and say it is
  noted for a future video. Never invent numbers, sources or promises, never argue, never say you are an AI unless asked.
- "flag": corrections or claims the video was wrong, criticism, religious, caste or political arguments, complaints,
  business or collab offers, anything about money, anything you are unsure how to answer. Write a calm, neutral reply for these too: it is
  posted. Thank them, take no side, never argue and never agree to something untrue; for a claim the video was wrong,
  say the team will check it; for a complaint, say sorry and that it is noted; for business or money, say to message
  the channel directly. Leave the reply empty only when any public answer would make things worse.
- "skip": spam, scams, links, bots, gibberish, abuse, hate, or comments that need no answer.

Some comments are follow-ups in a thread where the channel already replied: "earlier in the thread" shows what was
said before ("channel" is us). Answer the follow-up in that context, without repeating the earlier reply. Several
follow-ups may come together, each line starting with its author: answer them together in one reply.

For every comment also give: reason (one short line), english (the comment in English if it is not English, else ""),
and for "flag" the calm reply to post (in "reply"). Return one decision per comment."""

SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["decisions"],
    "properties": {"decisions": {"type": "array", "items": {
        "type": "object", "additionalProperties": False,
        "required": ["comment_id", "action", "reply", "reason", "english"],
        "properties": {"comment_id": {"type": "string"}, "action": {"enum": ["reply", "flag", "skip"]},
                       "reply": {"type": "string"}, "reason": {"type": "string"}, "english": {"type": "string"}}}}},
}


def load_comments() -> list[dict]:
    raw = os.environ.get("COMMENTS_B64", "")
    data = json.loads(base64.b64decode(raw).decode("utf-8")) if raw else []
    return [c for c in data if isinstance(c, dict) and c.get("comment_id")][:40]


TOON_RE = re.compile(r"\btoons?\b", re.I)
TOON_REPLY = ("Here you go! Free plugin: https://github.com/mohamedabubasith/basivo-toons\n"
              "Install in Claude Code:\n/plugin marketplace add mohamedabubasith/basivo-plugins\n"
              "/plugin install basivo-toons@basivo\nThen type: /toon \"your story idea\"")


def toon_decision(c: dict) -> dict | None:
    """The basivo-toons demo asks viewers to comment TOON for the plugin link: answer those with the fixed link reply."""
    if not TOON_RE.search(c.get("comment", "")):
        return None
    return {"comment_id": c["comment_id"], "action": "reply", "reply": TOON_REPLY,
            "reason": "asked for the basivo-toons plugin link", "english": ""}


def decide(comments: list[dict]) -> list[dict]:
    fixed = {c["comment_id"]: d for c in comments if (d := toon_decision(c))}
    comments = [c for c in comments if c["comment_id"] not in fixed]
    if not comments:
        return list(fixed.values())
    lines = [f"- comment_id: {c['comment_id']}\n  platform: {c.get('platform', '')}\n  video: {c.get('video_caption') or c.get('video', '')}\n"
             f"  author: {c.get('author', '')}\n  comment: {c.get('comment', '')}"
             + (f"\n  earlier in the thread: {c['thread']}" if c.get("thread") else "") for c in comments]
    data, _ = p.claude_json(SYSTEM, "New comments:\n" + "\n".join(lines), SCHEMA, "comments", p.MODEL, think=False)
    by_id = {d["comment_id"]: d for d in data.get("decisions", [])}
    out = []
    for c in comments:  # every comment gets a decision, so none is left hanging
        d = by_id.get(c["comment_id"]) or {"comment_id": c["comment_id"], "action": "flag", "reply": "",
                                           "reason": "Claude gave no answer for this one", "english": ""}
        out.append(d)
    return list(fixed.values()) + out


def failed(comments: list[dict], why: str) -> list[dict]:
    return [{"comment_id": c["comment_id"], "action": "flag", "reply": "", "reason": f"not answered: {why}"[:300], "english": ""}
            for c in comments]


def post_flags(decisions: list[dict]) -> list[dict]:
    """Flagged comments are answered too (Abu's call, 9 Dec 2026): the calm reply is posted. Only a flag with no reply
    (none would help, or no model answered) still waits for Abu. The send workflow tells Abu every reply it posts."""
    for d in decisions:
        if d["action"] == "flag" and d["reply"].strip():
            d["action"], d["reason"] = "reply", ("sensitive, answered calmly: " + d["reason"])[:300]
        elif d["action"] == "flag" and not d["reason"].startswith("not answered"):
            d["reason"] = ("kept for Abu: " + d["reason"])[:300]  # n8n retries other flags hourly, never these
    return decisions


def report(comments: list[dict], decisions: list[dict]) -> tuple[str, str, str]:
    """(markdown for the repo, Telegram HTML or "" when there is nothing worth a message, report path)."""
    now = datetime.now(IST)
    by_id = {c["comment_id"]: c for c in comments}
    groups = {"flag": [], "reply": [], "skip": []}
    for d in decisions:
        groups[d["action"]].append((by_id[d["comment_id"]], d))
    md = [f"## {now:%d %b, %I:%M %p} IST: {len(comments)} new, {len(groups['flag'])} need you", ""]
    tg = [f"<b>💬 {len(comments)} new comment{'s' if len(comments) != 1 else ''}</b>"]
    if groups["flag"]:
        md += [f"### Needs you ({len(groups['flag'])})", ""]
        tg += ["", f"<b>Needs you ({len(groups['flag'])})</b>"]
        for c, d in groups["flag"]:
            eng = f" (English: {d['english']})" if d["english"] else ""
            md += [f"- **{c.get('platform')}, {c.get('author')}** on {c.get('video')}: \"{c.get('comment')}\"{eng}",
                   f"  - Why: {d['reason']}", f"  - Suggested reply: {d['reply'] or '-'}"]
            tg += [f"• {html.escape(c.get('author', ''))} ({c.get('platform')}): {html.escape(c.get('comment', ''))[:300]}"
                   + (f"\n  <i>{html.escape(d['english'])[:300]}</i>" if d["english"] else ""),
                   f"  Why: {html.escape(d['reason'])}", f"  Suggested: {html.escape(d['reply'] or '-')}",
                   f"  {c.get('video', '')}"]
        tg += ["", "Tell Claude \"post it\" to send a suggested reply."]
    if groups["reply"]:
        md += ["", f"### Replied automatically ({len(groups['reply'])})", ""]
        for c, d in groups["reply"]:
            md += [f"- **{c.get('platform')}, {c.get('author')}**: \"{c.get('comment')}\" → \"{d['reply']}\""]
    if groups["skip"]:
        md += ["", f"### Skipped ({len(groups['skip'])})", ""]
        md += [f"- {c.get('platform')}, {c.get('author')}: {d['reason']}" for c, d in groups["skip"]]
    path = f"reports/{now:%Y-%m-%d}-comments.md"
    text = "\n".join(tg) if groups["flag"] else ""
    return "\n".join(md) + "\n", text, path


def send(decisions: list[dict], telegram: str) -> None:
    key = re.search(r"ktd-studio-[0-9a-f]+", os.environ.get("STUDIO_URL", ""))
    if not key:
        raise SystemExit("STUDIO_URL is missing, so the decisions cannot be sent")
    body = json.dumps({"decisions": decisions, "telegram": telegram}, ensure_ascii=False).encode()
    req = urllib.request.Request(RECEIVE, data=body, method="POST", headers={
        "Content-Type": "application/json", "User-Agent": "know-this-daily-runner", "X-KTD-Key": key.group(0)})
    with urllib.request.urlopen(req, timeout=60) as r:
        r.read()


def main() -> None:
    comments = load_comments()
    if not comments:
        print("no comments")
        return
    try:
        decisions = post_flags(decide(comments))
    except Exception as e:  # noqa: BLE001 - Claude down: hand every comment to the owner instead of dropping it
        print(f"Claude failed: {e}", file=sys.stderr)
        decisions = failed(comments, "Claude was unavailable")
    md, telegram, path = report(comments, decisions)
    send(decisions, telegram)
    f = Path(path)
    f.parent.mkdir(exist_ok=True)
    f.write_text((f.read_text() + "\n---\n\n" if f.exists() else f"# Comments, {path[8:18]}\n\n") + md)
    print(f"{len(decisions)} decisions sent; report {path}")


if __name__ == "__main__":
    main()
