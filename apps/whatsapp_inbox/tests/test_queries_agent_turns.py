"""When a turn of the agent left half-way is due again: nothing while none is, the end of its lease while somebody holds
it, and a minute after it was left when nobody does."""

import datetime as dt
from uuid import uuid4

import pytest
from django.utils import timezone

from apps.whatsapp_inbox.models.agent import AgentTurn, Proposal
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.queries.agent_turns import STUCK_AFTER
from apps.whatsapp_inbox.tests.conftest import HUB_DB, system

pytestmark = HUB_DB


@pytest.fixture
def turn() -> AgentTurn:
    return AgentTurn.objects.create(conversation=Conversation.objects.create(phone="+34600111222"))


def due() -> dt.datetime | None:
    return system("whatsapp_inbox.agent_turn.next_resume").at


def leave(turn: AgentTurn, **fields) -> AgentTurn:
    for name, value in fields.items():
        setattr(turn, name, value)
    turn.save()
    return turn


def test_with_every_message_answered_nothing_is_due(turn):
    assert due() is None
    message = uuid4()
    leave(turn, heard=message, done=message)
    assert due() is None


@pytest.mark.parametrize("done", [None, uuid4()], ids=["never answered", "answered another"])
def test_a_message_nobody_answered_is_due_a_minute_later(turn, done):
    leave(turn, heard=uuid4(), done=done)
    assert due() == turn.updated_at + STUCK_AFTER


def test_a_turn_somebody_holds_is_due_when_its_lease_ends(turn):
    until = timezone.now() + dt.timedelta(minutes=10)
    leave(turn, heard=uuid4(), lease=uuid4(), lease_until=until)
    assert due() == until


def test_a_yes_of_the_team_the_customer_was_not_told_of_is_due(turn):
    proposal = Proposal.objects.create(
        conversation=turn.conversation, asks="team", operation="a.b.c", status="done", expires_at=timezone.now()
    )
    assert due() == turn.updated_at + STUCK_AFTER
    proposal.told_at = timezone.now()
    proposal.save()
    assert due() is None
