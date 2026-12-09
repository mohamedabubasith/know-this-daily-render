from datetime import datetime

import backup_check as b


def run(name, title, at, status="completed"):
    return {"path": f".github/workflows/{name}.yml", "name": f"{name} {title}", "display_title": f"{name} {title}", "status": status, "created_at": at}


def ist(s):
    return datetime.fromisoformat(s + "+05:30")


def test_decide():
    b.BY_AFTERNOON, b.PER_DAY = 2, 3
    day = [run("render", "a", "2026-12-09T03:50:00Z"), run("render", "a", "2026-12-09T04:10:00Z")]  # one video, two runs
    assert b.decide(day, ist("2026-12-09T15:30:00"))[0]  # 1 of 2 by the afternoon
    two = day + [run("render", "b", "2026-12-09T08:20:00Z")]
    assert not b.decide(two, ist("2026-12-09T15:30:00"))[0]
    assert b.decide(two, ist("2026-12-09T23:45:00"))[0]  # 2 of 3 at night
    assert b.decide(two, ist("2026-12-10T06:00:00"))[0]  # yesterday short: catch up
    busy = two + [run("brain", "x", "2026-12-09T18:00:00Z", "in_progress")]
    assert not b.decide(busy, ist("2026-12-09T23:45:00"))[0]  # a video is on its way
    three = two + [run("render", "c", "2026-12-09T14:00:00Z")]
    assert not b.decide(three, ist("2026-12-10T06:00:00"))[0]
