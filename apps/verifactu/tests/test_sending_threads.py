"""A slow gateway holds nobody but its own chain (VERIFACTU-F15, F20), with the process's real threads
(``base.outbound``), real commits and the worker's real visits: while business A waits for the AEAT, business B's
ticket reaches it and the worker goes on with everybody's work; and a chain asked for from several places at once is
sent once, in its order. The gateway is stood in for (``gateway_answers``): nothing leaves this machine."""

import threading
import time

import pytest
from django.db import connections
from django.utils import timezone
from live.context import system_context
from live.operations import atomic

from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import HUB_DB_COMMITTED, A, B, answering, records_of, run, sendings_lost, ticket
from base import scheduler
from base.tenancy import limits
from base.tenancy.tests.concurrency import at_once

pytestmark = [
    HUB_DB_COMMITTED,
    pytest.mark.outbound_threads,
    pytest.mark.usefixtures("committed_factory_data", "committed_factory_data_b"),
]

WAIT_SECONDS = 10


def settled(done) -> None:
    deadline = time.monotonic() + WAIT_SECONDS
    while not done() and time.monotonic() < deadline:
        time.sleep(0.02)
    assert done()


class Slow:
    """The gateway keeps business A waiting until ``answer``; it notes who asked and whether a connection was held."""

    def __init__(self) -> None:
        self.asked, self.answer = threading.Event(), threading.Event()
        self.held: list[bool] = []

    def __call__(self, payload):
        if payload["hub"] == A.key:
            self.held.append(any(alias.connection is not None for alias in connections.all(initialized_only=True)))
            self.asked.set()
            assert self.answer.wait(WAIT_SECONDS)
        return answering()(payload)


@pytest.fixture
def slow(gateway_answers):
    slow = Slow()
    gateway_answers.set(slow)
    yield slow
    slow.answer.set()


def accepted() -> bool:
    return set(Record.objects.values_list("status", flat=True)) == {"accepted"}


def test_while_one_business_waits_for_the_aeat_the_ticket_of_another_reaches_it(slow, in_business_b):
    ticket()  # its sale is over: it did not wait for the AEAT
    assert slow.asked.wait(WAIT_SECONDS)

    with in_business_b():
        ticket(B)
        settled(accepted)

    assert not accepted()
    slow.answer.set()
    settled(accepted)
    assert slow.held == [False]


def test_the_answer_of_a_business_whose_only_place_is_taken_is_kept_once_it_is_free(slow, gateway_answers, monkeypatch):
    """On the Free plan one transaction of the business runs at a time: here somebody's, when the AEAT answers."""
    monkeypatch.setattr(limits, "SLOT_WAIT_SECONDS", 0.2)
    refused = threading.Event()
    real = limits.HubBusy.__init__

    def busy(self, *args, **kwargs):
        refused.set()
        real(self, *args, **kwargs)

    monkeypatch.setattr(limits.HubBusy, "__init__", busy)
    ticket()
    assert slow.asked.wait(WAIT_SECONDS)

    with atomic():
        assert Record.objects.get().status == "pending"  # it takes the place
        slow.answer.set()
        assert refused.wait(WAIT_SECONDS)

    settled(accepted)
    record, control = Record.objects.get(), SendControl.objects.get()
    assert (bool(record.csv), record.attempts, record.incident) == (True, 0, False)
    assert control.next_send_at > timezone.now()
    assert len(gateway_answers.calls) == 1


def test_the_workers_loop_never_waits_for_the_gateway(slow, in_business_b, worker_visits, monkeypatch):
    with sendings_lost(monkeypatch):
        ticket()
        with in_business_b():
            ticket(B)
    minute = scheduler.next_after("* * * * *", timezone.now())
    worker_visits.serve(timezone.now())

    worker_visits.serve(minute)  # it comes back with A's call still waiting

    assert slow.asked.wait(WAIT_SECONDS)
    assert not slow.answer.is_set()
    with in_business_b():
        settled(accepted)
    assert not accepted()
    slow.answer.set()
    settled(accepted)


@pytest.mark.usefixtures("plan_with_room")
def test_a_chain_asked_for_from_several_places_at_once_goes_once_and_in_order(gateway_answers, monkeypatch):
    def reply(payload):
        time.sleep(0.3)
        return answering()(payload)

    gateway_answers.set(reply)
    with sendings_lost(monkeypatch):
        for _ in range(3):
            ticket()
    behind = Record.objects.order_by("sequence")
    expected = [record.invoice_number for record in behind]

    results = at_once(
        ticket,
        ticket,
        lambda: run("verifactu.contingency.process", {}, system_context(A)),
        lambda: run("verifactu.contingency.process"),
    )
    assert all(not isinstance(result, Exception) for result in results), results
    settled(lambda: SendControl.objects.get().last_sent_at is not None)
    # What was sealed once the chain had left goes with the next sending, after the AEAT's wait.
    SendControl.objects.update(next_send_at=None)
    run("verifactu.contingency.process", {}, system_context(A))
    settled(accepted)

    sent = [number for _, payload in gateway_answers.calls for _, number in records_of(payload["envelope"])]
    assert sent[:3] == expected
    assert sent == list(Record.objects.order_by("sequence").values_list("invoice_number", flat=True))
