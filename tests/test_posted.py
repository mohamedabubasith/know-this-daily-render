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
