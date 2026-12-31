"""The agent's doors at erplora.com, called with the Hub's real network code on 127.0.0.1."""

import pytest

from apps.agent import gateway as doors
from base.tests.agent_turns import QUOTA, TURN, USAGE, together, wants, words
from base.tests.fake_gateway import gateway, signed

__all__ = ["gateway"]

ASKED = [{"role": "user", "content": "Hi"}]


@pytest.fixture(autouse=True)
def no_pauses(monkeypatch):
    monkeypatch.setattr(doors, "PAUSES", (0, 0))


def ask(**more):
    return doors.turn("tenant-a", messages=ASKED, tools=[], instructions="Be brief", **more)


def failed(**more) -> doors.Failed:
    with pytest.raises(doors.Failed) as caught:
        ask(**more)
    return caught.value


def refusal(status: int, code: str, **more) -> dict:
    return {"status": status, "json": {"error": {"code": code, "message": "x", **more}}}


def test_a_turn_is_signed_names_the_business_and_brings_the_words_and_the_calls(gateway):
    gateway.reply(TURN, json=together(wants("task.task.list", {}), text="Let me look."))
    said = ask(continuation="token-0")
    [seen] = gateway.sent(TURN)
    assert signed(seen)
    assert seen.body == {"hub": "tenant-a", "messages": ASKED, "tools": [], "instructions": "Be brief", "continuation": "token-0"}
    assert (said.text, said.continuation) == ("Let me look.", "token-1")
    assert [(call.id, call.name) for call in said.calls] == [("call_1", "read")]


def test_the_level_travels_with_the_turn(gateway):
    gateway.reply(TURN, json=words("Hi"))
    ask(level="deep")
    assert gateway.sent(TURN)[0].body["level"] == "deep"


def test_a_first_turn_carries_no_continuation(gateway):
    gateway.reply(TURN, json=words("Hi"))
    assert ask().calls == ()
    assert "continuation" not in gateway.sent(TURN)[0].body


def test_what_may_mend_is_tried_three_times(gateway):
    gateway.reply(TURN, **refusal(502, "agent.provider_unavailable", retriable=True))
    gateway.reply(TURN, **refusal(429, "rate_limited"))
    gateway.reply(TURN, json=words("Hi"))
    assert ask().text == "Hi"
    for _ in range(3):
        gateway.reply(TURN, **refusal(502, "agent.provider_unavailable", retriable=True))
    assert failed().code == "agent.provider_unavailable"
    assert len(gateway.sent(TURN)) == 6


@pytest.mark.parametrize(
    ("status", "code"), [(429, "agent.quota_exceeded"), (403, "agent.not_included"), (503, "agent.no_model")]
)
def test_what_does_not_mend_is_not_tried_again(gateway, status, code):
    gateway.reply(TURN, **refusal(status, code, retriable=False))
    assert failed().code == code
    assert len(gateway.sent(TURN)) == 1


def test_a_door_not_reached_and_one_that_says_nothing_have_a_code_of_ours(gateway, settings):
    for _ in range(3):
        gateway.reply(TURN, status=500, content=b"<html>")
    assert failed().code == "agent.unavailable"
    settings.SAAS_INTERNAL_URL = "http://127.0.0.1:9"
    assert failed().code == "agent.unreachable"


def test_an_answer_that_is_not_the_door_s_is_no_answer(gateway):
    gateway.reply(TURN, status=200, content=b"<html>")
    assert failed().code == "agent.unavailable"


def test_the_month_is_asked_once(gateway):
    gateway.reply(USAGE, json=QUOTA)
    assert doors.usage("tenant-a") == QUOTA
    assert gateway.sent(USAGE)[0].body == {"hub": "tenant-a"}
    gateway.reply(USAGE, **refusal(502, "x", retriable=True))
    with pytest.raises(doors.Failed):
        doors.usage("tenant-a")
    assert len(gateway.sent(USAGE)) == 2
