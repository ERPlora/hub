"""Every record sealed sends its chain once its COMMIT is made (VERIFACTU-F15), and the scheduled pass leaves its
sendings the same way (VERIFACTU-F20): the call to the gateway waits with no operation running, is made once, and what it
could not deliver goes ahead of the next record of the chain. Only the gateway's transport is stood in for
(``gateway_answers``); what the AEAT says is its real answer."""

import datetime as dt

import pytest
from django.db import OperationalError
from django.utils import timezone
from live.context import system_context
from live.operations import atomic, current_operation

from apps.verifactu import gateway
from apps.verifactu.models.audit import Event
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.records import Record
from apps.verifactu.services import turns
from apps.verifactu.tests.conftest import HUB_DB, A, after_commit, answering, records_of, run, ticket
from apps.verifactu.tests.write_checks import outbox
from base import outbound

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]

UNREACHABLE = gateway.Reply(kind=gateway.UNREACHABLE, message="The gateway answered HTTP 503: Busy.")
NO_ANSWER = gateway.Reply(kind=gateway.UNKNOWN, message="read timeout")


def sealed() -> Record:
    return Record.objects.get(invoice_id=ticket().id)


def queue_pass():
    """The queue's pass as the scheduled task runs it: as the system."""
    return run("verifactu.contingency.process", {}, system_context(A))


def numbers_sent(gateway_answers) -> list[list[str]]:
    """The invoices each call to the gateway carried, in the order of its envelope."""
    return [[number for _, number in records_of(payload["envelope"])] for _, payload in gateway_answers.calls]


def status_of(record: Record) -> str:
    return Record.objects.get(pk=record.pk).status


def test_a_ticket_goes_to_the_aeat_once_its_sale_is_committed_and_never_before(gateway_answers):
    gateway_answers.set(answering())

    with after_commit():
        record = sealed()
        assert gateway_answers.calls == []

    assert numbers_sent(gateway_answers) == [[record.invoice_number]]
    record.refresh_from_db()
    assert (record.status, record.attempts, record.incident) == ("accepted", 0, False)
    assert record.transmitted_at is not None
    # The same notices as the pass leaves.
    assert outbox("verifactu.record.transmitted")[0]["record_ids"] == [str(record.id)]
    [event] = Event.objects.filter(kind=Event.Kind.QUEUE_PROCESSED)
    assert (event.actor, event.params["sent"], event.params["accepted"]) == ("system", 1, 1)
    assert len(outbox("verifactu.contingency.processed")) == 1


def test_a_sale_that_is_undone_sends_nothing(gateway_answers):
    gateway_answers.set(answering())

    with after_commit(), pytest.raises(RuntimeError), atomic():
        ticket()
        raise RuntimeError("the sale is undone")

    assert gateway_answers.calls == []


def test_a_correction_and_a_cancellation_send_themselves_too(gateway_answers):
    gateway_answers.set(answering("alta_2007_aceptado_con_errores_2026-08-02.xml"))
    with after_commit():
        first = sealed()
    for name, more in (("verifactu.record.correct", {}), ("verifactu.record.cancel", {"reason": "Issued by mistake"})):
        SendControl.objects.update(next_send_at=None)
        gateway_answers.set(answering())
        with after_commit():
            run(name, {"record_id": str(first.id), **more})

    sent = [records_of(payload["envelope"]) for _, payload in gateway_answers.calls]
    number = first.invoice_number
    assert sent == [[("Alta", number)], [("Alta", number)], [("Anulacion", number)]]


def test_the_gateway_is_waited_for_with_no_operation_running(gateway_answers):
    running = []

    def reply(payload):
        running.append(current_operation.get())
        return answering()(payload)

    gateway_answers.set(reply)
    with after_commit():
        sealed()
    SendControl.objects.update(next_send_at=None)
    waiting = sealed()  # left for the pass
    with after_commit():
        queue_pass()

    assert running == [None, None]
    assert status_of(waiting) == "accepted"


@pytest.mark.parametrize(("failure", "left"), [(UNREACHABLE, "pending"), (NO_ANSWER, "sent")], ids=["no contact", "no answer"])
def test_a_failed_sending_is_tried_once_and_goes_ahead_of_the_next_record(gateway_answers, failure, left):
    gateway_answers.set(failure)
    with after_commit():
        first = sealed()

    assert len(gateway_answers.calls) == 1
    first.refresh_from_db()
    assert (first.status, first.attempts, bool(first.wait_reason)) == (left, 1, True)
    assert first.next_attempt_at > timezone.now() + dt.timedelta(minutes=4)

    gateway_answers.set(answering())
    with after_commit():
        second = sealed()

    assert numbers_sent(gateway_answers)[1:] == [[first.invoice_number, second.invoice_number]]
    assert "<sum1:Incidencia>S</sum1:Incidencia>" in gateway_answers.calls[-1][1]["envelope"]
    assert (status_of(first), status_of(second)) == ("accepted", "accepted")


def test_a_record_sealed_inside_the_aeats_wait_waits_for_its_hour(gateway_answers, monkeypatch):
    gateway_answers.set(answering())
    with after_commit():
        sealed()
    with after_commit():
        second = sealed()
        queue_pass()
    assert len(gateway_answers.calls) == 1
    assert status_of(second) == "pending"

    at = SendControl.objects.get().next_send_at
    monkeypatch.setattr(timezone, "now", lambda: at)
    with after_commit():
        queue_pass()

    assert numbers_sent(gateway_answers)[1:] == [[second.invoice_number]]
    assert status_of(second) == "accepted"


def test_the_scheduled_pass_leaves_its_sendings_for_after_its_commit(gateway_answers):
    gateway_answers.set(answering())
    record = sealed()

    with after_commit():
        out = queue_pass()
        assert (out.sent, out.waiting) == (0, 1)
        assert gateway_answers.calls == []

    assert status_of(record) == "accepted"


def test_a_server_without_the_gateway_says_why_the_record_waits(settings):
    settings.VERIFACTU_GATEWAY_URL = ""
    with after_commit():
        record = sealed()

    record.refresh_from_db()
    assert (record.status, record.wait_reason, record.attempts) == ("pending", "gateway_unavailable", 0)
    assert len(outbox("verifactu.contingency.processed")) == 1  # the queue's screens show the reason


# ── The answer is kept, however busy the business's database is when it arrives ──────────────────────────────────


def keeping_fails(monkeypatch, times: int) -> list[int]:
    """The next ``times`` tries to keep an answer lose their connection half-way; the tries made."""
    real, tries = turns.settle, []

    def settle(*args):
        tries.append(1)
        if len(tries) <= times:
            raise OperationalError("the connection was lost")
        return real(*args)

    monkeypatch.setattr(turns, "settle", settle)
    return tries


def test_an_answer_whose_keeping_failed_for_a_moment_is_kept_without_asking_again(gateway_answers, monkeypatch):
    gateway_answers.set(answering())
    tries = keeping_fails(monkeypatch, times=1)

    with after_commit():
        record = sealed()

    record.refresh_from_db()
    assert (record.status, bool(record.csv), record.attempts) == ("accepted", True, 0)
    assert SendControl.objects.get().next_send_at > timezone.now()
    assert (len(tries), len(gateway_answers.calls)) == (2, 1)


def test_an_answer_that_could_not_be_kept_is_told_and_never_asked_again_by_that_sending(
    gateway_answers, monkeypatch, caplog
):
    gateway_answers.set(answering())
    monkeypatch.setattr(outbound, "INSIST_SECONDS", 0.3)
    tries = keeping_fails(monkeypatch, times=1000)

    with after_commit():
        record = sealed()

    assert len(tries) > 1
    assert len(gateway_answers.calls) == 1
    control = SendControl.objects.get()
    assert control.sending_until > timezone.now()  # the scheduled pass sends it once the lease is over
    assert status_of(record) == "pending"
    [told] = [entry for entry in caplog.records if entry.name == "apps.verifactu.services.dispatch"]
    assert told.levelname == "ERROR"
    assert str(control.sending_id) in told.getMessage() and "answered" in told.getMessage()
    assert record.issuer_nif not in told.getMessage()


def test_insisting_ends_well_before_the_turn_does():
    margin = turns.LEASE.total_seconds() - gateway.LONGEST_WAIT_SECONDS
    assert outbound.INSIST_SECONDS <= margin / 2
