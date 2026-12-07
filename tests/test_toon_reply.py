from comments import toon_decision, TOON_REPLY


def test_toon_comment_gets_link():
    d = toon_decision({"comment_id": "1", "comment": "TOON please!"})
    assert d["action"] == "reply" and d["reply"] == TOON_REPLY and "basivo-toons" in d["reply"]


def test_other_comment_untouched():
    assert toon_decision({"comment_id": "2", "comment": "Nice cartoon"}) is None
    assert toon_decision({"comment_id": "3", "comment": "cartoons are fun"}) is None
