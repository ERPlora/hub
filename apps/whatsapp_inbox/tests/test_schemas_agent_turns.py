"""What a turn of the agent takes: the event of a message received as it comes, and rounds that ask for something."""

from uuid import uuid4

import pydantic
import pytest

from apps.whatsapp_inbox.schemas.agent_turns import HearIn, RoundIn


def test_a_message_is_the_agent_s_unless_the_event_says_a_person_has_it():
    assert HearIn(id=uuid4()).auto_reply_paused is False


def test_a_round_asks_for_something():
    round_ = {"conversation_id": uuid4(), "lease": uuid4()}
    assert RoundIn(**round_, calls=[{"id": "1", "name": "a.b.c"}]).calls[0].arguments == "{}"
    with pytest.raises(pydantic.ValidationError):
        RoundIn(**round_, calls=[])
