import posted


def test_same_subject():
    assert posted.same_subject("Ellora's Kailasa Temple Carved Top-Down", "The Temple Carved From One Rock")
    assert posted.same_subject("Octopus: Three Hearts, Blue Blood", "The Animal With 3 Hearts and Blue Blood")
    assert not posted.same_subject("Why Blue Whales Have Huge Hearts", "Octopus: three hearts and blue blood")
    assert not posted.same_subject("Konark Sun Temple wheels tell time", "Ellora's Kailasa temple carved top-down")


def test_add_skips_logged_video(tmp_path, monkeypatch):
    monkeypatch.setattr(posted, "LOG", tmp_path / "posted.jsonl")
    assert posted.add({"topic": "a b", "youtube": "https://youtube.com/shorts/rkmFyN2Bw70"})
    assert not posted.add({"title": "x", "youtube": "https://www.youtube.com/watch?v=rkmFyN2Bw70"})
    assert posted.repeats("Kailasa temple", titles=["Kailasa Temple Mystery"]) == ["Kailasa Temple Mystery"]


def test_family_blocks_same_civilisation_under_new_title():
    rows = [{"date": "2026-12-05", "topic": "Dholavira's 4,500-Year-Old Water City", "title": "The Desert City That Never Ran Out of Water"},
            {"date": "2026-12-06", "topic": "Lothal's 4,400-Year-Old Dockyard", "title": "Lothal Dock"}]
    brick = posted.plan_text({"topic": "The 4,500-Year-Old Standard Brick", "title_idea": "Every Brick Was the Same",
                              "points": ["The same 1:2:4 brick turns up at Mohenjo-daro, Harappa and Lothal."]})
    assert len(posted.family_repeats(brick, rows=rows)) == 2
    assert posted.family_repeats("சிந்து சமவெளி நாகரிகம் கழிவுநீர்", rows=rows)  # Tamil plan text too
    assert posted.family_repeats("Great Bath secrets", rows=rows, titles=["Mohenjo-daro's Great Bath"])
    assert not posted.family_repeats("India's industrial revolution: why textile industry moved", rows=rows)
    assert not posted.family_repeats("Octopus: three hearts and blue blood", rows=rows)


def test_remembered_plan_blocks_its_family(tmp_path, monkeypatch):
    monkeypatch.setattr(posted, "LOG", tmp_path / "posted.jsonl")
    monkeypatch.setattr(posted, "PLANNED", tmp_path / "planned.jsonl")
    posted.remember_plan({"topic": "Konark's sundial wheels", "title_idea": "A Temple That Tells Time", "points": []}, "j1")
    assert posted.family_repeats("Konark Sun Temple chariot") == ["Konark Sun Temple wheels: A Temple That Tells Time (" +
                                                                  posted.load(posted.PLANNED)[0]["date"] + ")"]
    assert posted.repeats("A Temple That Tells Time")
