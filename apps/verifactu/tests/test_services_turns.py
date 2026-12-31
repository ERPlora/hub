"""The turn of a chain (``verifactu.sending.claim`` and ``verifactu.sending.record``; VERIFACTU-F15, F20, F25): one
sending at a time has it, for as long as its lease, and only whoever has it keeps what the AEAT answered."""

import datetime as dt

import pytest
from django.utils import timezone
from live.context import system_context
from live.operations import get

from apps.verifactu import gateway
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.records import Record
from apps.verifactu.services import turns
from apps.verifactu.tests.conftest import HUB_DB, A, answering, ctx_for, run, ticket
from apps.verifactu.tests.write_checks import code_of

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]


@pytest.fixture(autouse=True)
def _gateway(gateway_answers):
    gateway_answers.set(answering())


def sealed() -> Record:
    return Record.objects.get(invoice_id=ticket().id)


def claimed(record: Record):
    chain = {"issuer_nif": record.issuer_nif, "environment": record.environment}
    return run("verifactu.sending.claim", chain, system_context(A)).outgoing


def recorded(outgoing, reply=None):
    reply = reply or answering()({"envelope": outgoing.envelope})
    return run("verifactu.sending.record", {"outgoing": outgoing, "reply": reply}, system_context(A))


def next_pass() -> dt.datetime | None:
    return run("verifactu.contingency.next_pass", {}, system_context(A)).at


def lease_over(monkeypatch) -> None:
    later = SendControl.objects.get().sending_until
    monkeypatch.setattr(timezone, "now", lambda: later)


def test_only_the_system_takes_a_turn():
    for name in ("verifactu.sending.claim", "verifactu.sending.record"):
        assert not ctx_for("hub_owner").has(get(name).permission)
        assert get(name).expose_api is False


def test_the_lease_outlasts_the_longest_call():
    assert turns.LEASE > dt.timedelta(seconds=gateway.LONGEST_WAIT_SECONDS)


def test_a_chain_being_sent_is_nobody_elses(gateway_answers):
    record = sealed()
    outgoing = claimed(record)
    assert outgoing.record_ids == [record.id]
    late = sealed()

    assert claimed(record) is None
    by_hand = run("verifactu.contingency.process")
    assert (by_hand.sent, by_hand.waiting) == (0, 2)
    assert code_of(lambda: run("verifactu.record.transmit", {"record_id": str(late.id)})) == "verifactu.sending"
    assert next_pass() == SendControl.objects.get().sending_until
    assert gateway_answers.calls == []

    recorded(outgoing)
    assert Record.objects.get(pk=record.pk).status == "accepted"
    assert Record.objects.get(pk=late.pk).status == "pending"  # sealed after it left: the next one carries it
    control = SendControl.objects.get()
    assert (control.sending_id, control.sending_until) == (None, None)
    assert next_pass() == control.next_send_at


def test_a_sending_that_never_came_back_is_sent_again_as_late(monkeypatch):
    record = sealed()
    lost = claimed(record)
    assert lost.incident is False
    lease_over(monkeypatch)

    again = claimed(record)

    assert (again.record_ids, again.incident) == ([record.id], True)
    assert again.sending_id != lost.sending_id


def test_a_record_sealed_after_a_lost_sending_ended_is_not_late(monkeypatch):
    lost = sealed()
    claimed(lost)
    Record.objects.filter(pk=lost.pk).update(status="accepted")  # «Ask the AEAT» found it
    lease_over(monkeypatch)
    later = sealed()

    outgoing = claimed(later)

    assert (outgoing.record_ids, outgoing.incident) == ([later.id], False)


def test_an_answer_that_comes_once_another_has_the_turn_is_not_kept(monkeypatch):
    record = sealed()
    lost = claimed(record)
    lease_over(monkeypatch)
    again = claimed(record)

    recorded(lost, gateway.Reply(kind=gateway.UNREACHABLE, message="too late"))
    record.refresh_from_db()
    assert (record.status, record.attempts) == ("pending", 0)
    assert SendControl.objects.get().sending_id == again.sending_id

    recorded(again)
    record.refresh_from_db()
    assert record.status == "accepted"


def test_a_record_found_in_the_aeat_meanwhile_stays_registered():
    known, other = sealed(), sealed()
    outgoing = claimed(known)
    Record.objects.filter(pk=known.pk).update(status="accepted")  # «Ask the AEAT» found it

    recorded(outgoing, gateway.Reply(kind=gateway.UNKNOWN, message="read timeout"))

    assert Record.objects.get(pk=known.pk).status == "accepted"
    assert Record.objects.get(pk=other.pk).status == "sent"


def test_with_every_record_found_in_the_aeat_meanwhile_the_turn_just_ends():
    record = sealed()
    outgoing = claimed(record)
    Record.objects.filter(pk=record.pk).update(status="accepted")

    assert recorded(outgoing, gateway.Reply(kind=gateway.UNREACHABLE, message="down")).sent == 0

    assert SendControl.objects.get().sending_until is None
    assert Record.objects.get(pk=record.pk).attempts == 0
