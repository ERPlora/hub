"""A message waits for a worker to begin its turn: since when is what the worker's metric reads, and any worker with a free
thread begins it, not only the one that was given it (``base.agent_waits``)."""

import datetime as dt
from unittest import mock

import pytest
from django.utils import timezone

from apps.whatsapp_inbox.models.agent import AgentTurn
from apps.whatsapp_inbox.queries import agent_turns
from apps.whatsapp_inbox.services import agent_turns as services
from apps.whatsapp_inbox.tests.agent_talk import CHAT, door_takes, outbound, writes
from apps.whatsapp_inbox.tests.conftest import A, HUB_DB_COMMITTED, connect
from base import agent_waits, hub_visits, outbound as threads, visit_index
from base.tests.agent_turns import said

pytestmark = HUB_DB_COMMITTED

ANSWER = "Abrimos a las nueve."


@pytest.fixture
def busy():
    """The worker given the turn has no free thread for it: it keeps it in its memory."""
    return lambda: mock.patch.object(threads, "_submit", lambda job: None)


@pytest.fixture
def two_workers():
    """Two workers that share the list of visits, as they do in Valkey."""
    index = visit_index.VisitIndex()
    workers = [hub_visits.HubVisits(index=index) for _ in range(2)]
    yield workers
    for worker in workers:
        worker.close()


def asked(gateway) -> int:
    return len(gateway.sent(CHAT))


def test_a_second_worker_begins_in_seconds_the_turn_the_first_one_holds(gateway, two_workers, busy):
    first, second = two_workers
    connect()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=said(ANSWER))
    writes("¿A qué hora abrís?", 1)
    now = timezone.now()
    with busy():
        first.serve(now)
    assert asked(gateway) == 0 and agent_turns.waiting_since() is not None

    second.serve(now + agent_waits.AGAIN)

    assert asked(gateway) == 1 and outbound()[-1] == ANSWER


def test_a_turn_waits_from_its_first_message_until_a_worker_begins_it(gateway, two_workers, busy):
    first, _ = two_workers
    connect()
    writes("Hola", 1)
    now = timezone.now()
    with busy():
        first.serve(now)
        since = agent_turns.waiting_since()
        writes("¿A qué hora abrís?", 2)
        first.serve(now + dt.timedelta(minutes=2))
        assert agent_turns.waiting_since() == since

    services.claim(services.system_context(A), services.TurnRefIn(conversation_id=AgentTurn.objects.get().conversation_id))
    assert agent_turns.waiting_since() is None


def test_what_arrives_while_x_does_not_wait_for_a_worker(gateway, two_workers, busy):
    first, _ = two_workers
    connect()
    writes("Hola", 1)
    with busy():
        first.serve(timezone.now())
    ref = services.TurnRefIn(conversation_id=AgentTurn.objects.get().conversation_id)
    services.claim(services.system_context(A), ref)

    services.wait(ref.conversation_id)

    assert agent_turns.waiting_since() is None
