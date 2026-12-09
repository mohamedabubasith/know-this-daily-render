"""Backup starter on GitHub's own schedule (backup.yml), for when n8n's timers and Claude's scheduled task both miss a
video. Three checks a day (IST): 6:00 looks at yesterday, 15:30 and 23:45 at today. If the day has fewer videos than it
should by then and nothing is running, it calls the studio's "GitHub Backup" webhook in n8n (secret N8N_BACKUP_URL),
which starts the normal daily video. Posting still goes through n8n: if n8n is down, the call fails, this run fails and
GitHub emails the owner.

  python3 backup_check.py            decide and start if needed
  python3 backup_check.py --dry-run  only print the decision
"""
from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

IST = timezone(timedelta(hours=5, minutes=30))
PER_DAY = int(os.environ.get("PER_DAY", "3"))  # videos a day
BY_AFTERNOON = int(os.environ.get("BY_AFTERNOON", "2"))  # videos due before the 15:30 check
BUSY_MIN = 60  # a run started this recently (or still running) means a video is on its way


def decide(runs: list[dict], now: datetime) -> tuple[bool, str]:
    """Whether to start a video now, and why. runs: GitHub workflow runs (path, display_title, status, created_at)."""
    now = now.astimezone(IST)
    kind = lambda r: r.get("path", "").rsplit("/", 1)[-1].removesuffix(".yml")  # "name" is the run's title, not the workflow
    mine = [r for r in runs if kind(r) in ("render", "brain")]
    for r in mine:
        age = (now - datetime.fromisoformat(r["created_at"].replace("Z", "+00:00"))).total_seconds() / 60
        if r.get("status") in ("queued", "in_progress", "waiting", "pending") or age < BUSY_MIN:
            return False, f"busy: {r.get('display_title', '')} ({r.get('status')}, {age:.0f} min ago)"
    if now.hour < 10:
        day, need = (now - timedelta(days=1)).date(), PER_DAY
    elif now.hour < 20:
        day, need = now.date(), BY_AFTERNOON
    else:
        day, need = now.date(), PER_DAY
    videos = {r.get("display_title") for r in runs if kind(r) == "render"
              and datetime.fromisoformat(r["created_at"].replace("Z", "+00:00")).astimezone(IST).date() == day}
    if len(videos) >= need:
        return False, f"{day}: {len(videos)} of {need} videos, nothing missed"
    return True, f"{day}: {len(videos)} of {need} videos, starting one"


def main() -> int:
    repo, token = os.environ["GITHUB_REPOSITORY"], os.environ["GH_TOKEN"]
    runs = []
    for wf in ("render.yml", "brain.yml"):  # asked per workflow: the frequent comment runs would crowd them out
        req = urllib.request.Request(f"https://api.github.com/repos/{repo}/actions/workflows/{wf}/runs?per_page=60",
                                     headers={"Authorization": f"Bearer {token}", "Accept": "application/vnd.github+json"})
        try:
            runs += json.load(urllib.request.urlopen(req, timeout=60))["workflow_runs"]
        except urllib.error.HTTPError as e:
            if e.code != 404:  # Map The News has no brain.yml
                raise
    go, why = decide(runs, datetime.now(IST))
    print(why, flush=True)
    if not go or "--dry-run" in sys.argv:
        return 0
    url = os.environ.get("N8N_BACKUP_URL", "")
    if not url:
        print("N8N_BACKUP_URL is not set", flush=True)
        return 1
    body = json.dumps({"source": "github-backup", "why": why}).encode()
    with urllib.request.urlopen(urllib.request.Request(url, body, {"Content-Type": "application/json"}), timeout=60) as r:
        print(f"n8n answered {r.status}: daily video started", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
