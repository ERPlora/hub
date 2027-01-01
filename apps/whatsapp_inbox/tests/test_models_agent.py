"""The agent's work on a conversation and what it proposes, as the business keeps them."""

import pytest
from django.utils import timezone

from apps.whatsapp_inbox.models.agent import AgentTurn, Proposal
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.tests.conftest import HUB_DB, violates

pytestmark = HUB_DB


@pytest.fixture
def conversation():
    return Conversation.objects.create(phone="+34600111222")


def test_a_conversation_has_one_turn_of_the_agent(conversation):
    AgentTurn.objects.create(conversation=conversation)
    assert violates("conversation_id", lambda: AgentTurn.objects.create(conversation=conversation))


def test_a_proposal_waits_until_somebody_answers_it(conversation):
    proposal = Proposal.objects.create(
        conversation=conversation, asks=Proposal.Asks.TEAM, operation="a.b.c", arguments={}, expires_at=timezone.now()
    )
    assert proposal.status == Proposal.Status.OPEN
    assert proposal.told_at is None
