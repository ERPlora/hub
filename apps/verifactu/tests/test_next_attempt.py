"""The «Next attempt» a record still to be sent shows, in its detail and in the queue (VERIFACTU-F17, F20): the time
it really goes out, never before the time the AEAT asked its chain to wait between two sends."""

import datetime as dt

import pytest
from django.utils import timezone

from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.config import Environment
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import HUB_DB, manual, run

pytestmark = HUB_DB

OTHER_ISSUER = "A58818501"


def ticket() -> Record:
    invoice = manual(
        [{"description": "Cut", "quantity": "1", "unit_price": 1000, "tax_rate": "21"}],
        series_code="TICKET",
    )
    return Record.objects.get(pk=run("verifactu.record.create", {"invoice_id": str(invoice.id)}).record.id)


@pytest.fixture
def two(issuer):
    records = [ticket(), ticket()]
    # The records read here are of the AEAT's testing environment, never of production.
    assert {record.environment for record in records} == {Environment.TESTING}
    return records


def aeat_wait(seconds: int) -> dt.datetime:
    """The AEAT asks the chain to wait ``seconds`` before its next send, as its answer to the last one does."""
    until = timezone.now() + dt.timedelta(seconds=seconds)
    SendControl.objects.update(next_send_at=until)
    return until


def detail_of(record: Record):
    return run("verifactu.record.get", {"record_id": str(record.id)})


def test_a_record_sealed_while_the_aeat_waits_goes_out_when_the_wait_ends(two):
    until = aeat_wait(40)
    assert two[1].next_attempt_at < until
    assert detail_of(two[1]).next_attempt_at == until


def test_a_record_whose_own_retry_comes_later_shows_its_own(two):
    aeat_wait(40)
    later = timezone.now() + dt.timedelta(minutes=10)
    Record.objects.filter(pk=two[1].id).update(attempts=1, wait_reason="unknown", next_attempt_at=later)
    assert detail_of(two[1]).next_attempt_at == later


def test_without_a_wait_of_the_aeat_a_record_shows_its_own_time(two):
    SendControl.objects.update(next_send_at=None)
    assert detail_of(two[1]).next_attempt_at == two[1].next_attempt_at


def test_a_wait_of_another_chain_does_not_move_a_record(two):
    SendControl.objects.update(issuer_nif=OTHER_ISSUER)
    aeat_wait(40)
    assert detail_of(two[1]).next_attempt_at == two[1].next_attempt_at


def test_a_wait_of_the_same_issuer_in_the_other_environment_does_not_move_a_record(two):
    SendControl.objects.create(issuer_nif=two[1].issuer_nif, environment=Environment.PRODUCTION)
    aeat_wait(40)
    SendControl.objects.filter(environment=Environment.TESTING).update(next_send_at=None)
    assert detail_of(two[1]).next_attempt_at == two[1].next_attempt_at


def test_the_queue_shows_the_end_of_the_wait(two):
    until = aeat_wait(40)
    rows = run("verifactu.contingency.list").rows
    assert [row.next_attempt_at for row in rows] == [until, until]


def test_the_queue_sorts_by_the_time_it_shows(two):
    # The second record moves to a chain of its own that does not wait, and its own retry comes in five minutes: it
    # goes out before the first one, whose chain waits twenty.
    soon = timezone.now() + dt.timedelta(minutes=5)
    Record.objects.filter(pk=two[1].id).update(issuer_nif=OTHER_ISSUER, next_attempt_at=soon)
    SendControl.objects.create(issuer_nif=OTHER_ISSUER, environment=two[1].environment)
    until = aeat_wait(20 * 60)
    SendControl.objects.filter(issuer_nif=OTHER_ISSUER).update(next_send_at=None)
    page = run("verifactu.contingency.list", {"sort": "next_attempt_at", "dir": "asc"})
    assert [(row.id, row.next_attempt_at) for row in page.rows] == [(two[1].id, soon), (two[0].id, until)]


def test_what_waits_for_the_aeat_is_not_due_yet(two):
    aeat_wait(40)
    assert run("verifactu.stats.contingency_summary").overdue_count == 0
    SendControl.objects.update(next_send_at=None)
    assert run("verifactu.stats.contingency_summary").overdue_count == 2
