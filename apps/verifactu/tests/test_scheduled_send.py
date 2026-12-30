"""The queue's send as the worker runs it (VERIFACTU-F20): the scheduled task ``verifactu.process_queue``
through ``base.scheduler``, at most every minute and only while the queue has something to send, as the system on the
business's own scope.

``respx`` stands in for the SaaS's gateway (``/internal/verifactu/submit``) and answers with the AEAT's real
preproduction answer ``rotation_a_2026-09-22.xml``, rewritten only to name the test's invoices: nothing reaches
the AEAT, and nothing it says is invented. The task runs on the worker's clock; the records and the AEAT's waiting time
(``TiempoEsperaEnvio``) are kept on the real one, so the task's next run after the wait is a minute of the real clock.
"""

import datetime as dt
import json
import time

import httpx
import pytest
import respx
from django.utils import timezone

from apps.verifactu import gateway
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.records import Record
from apps.verifactu.tests.conftest import (
    HUB_DB,
    HUB_DB_COMMITTED,
    A,
    aeat_answer,
    after_commit,
    manual,
    records_of,
    run,
    schedule_alone,
    sendings_lost,
)
from base import scheduler
from base.models.scheduler import TaskSchedule

pytestmark = HUB_DB

URL = "http://saas.internal:8001"
ANSWER = "rotation_a_2026-09-22.xml"
QUEUE = "verifactu.process_queue"
EVERY_MINUTE = "* * * * *"
VERIFACTU = frozenset({"verifactu"})


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="verifactu", name="process_queue").next_run


@pytest.fixture
def worker(settings, monkeypatch):
    """The worker's scope and the gateway's address; the queue's task alone on the scheduler, and its first minute."""
    settings.WORKER_SCOPE_SLUG = A.key
    settings.VERIFACTU_GATEWAY_URL = URL
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)
    return schedule_alone(QUEUE)


@pytest.fixture
def aeat():
    """The gateway answers every submission with the AEAT's acceptance of each record it carries."""

    def answer(request: httpx.Request) -> httpx.Response:
        envelope = json.loads(request.content)["envelope"]
        body = aeat_answer(ANSWER, records_of(envelope))
        return httpx.Response(200, json={"aeat_status": 200, "aeat_body": body})

    with respx.mock(assert_all_called=False) as mock:
        yield mock.post(f"{URL}{gateway.SUBMIT_PATH}").mock(side_effect=answer)


def visit(minute: dt.datetime) -> list[str]:
    """What the worker's visit to the business does for the queue at ``minute``: its task, what that leaves for after its
    COMMIT, and its next time worked out again."""
    with after_commit():
        ran = scheduler.run_due(minute, scope=A, active=VERIFACTU)
    scheduler.refresh(minute, scope=A, active=VERIFACTU)
    return ran


def sealed_ticket(price: int = 1000) -> Record:
    invoice = manual(
        [
            {
                "description": "Cut",
                "quantity": "1",
                "unit_price": price,
                "tax_rate": "21",
            }
        ],
        series_code="TICKET",
    )
    return Record.objects.get(
        pk=run("verifactu.record.create", {"invoice_id": str(invoice.id)}).record.id
    )


def test_the_worker_sends_the_queue_on_its_minute_and_takes_the_aeats_acceptance(
    issuer, worker, aeat
):
    record = sealed_ticket()
    assert record.status == "pending"

    assert scheduler.run_due(worker - dt.timedelta(seconds=30)) == []
    with after_commit():
        assert scheduler.run_due(worker) == [QUEUE]

    assert aeat.call_count == 1
    sent = json.loads(aeat.calls.last.request.content)
    assert (sent["hub"], sent["environment"]) == (A.key, "testing")
    record.refresh_from_db()
    assert (record.status, record.csv) == ("accepted", "A-86MZ448LPLEBV7")


def test_a_record_sealed_inside_the_aeats_wait_brings_the_task_at_the_first_minute_after_it(
    issuer, worker, aeat, monkeypatch
):
    sealed_ticket()
    visit(worker)
    assert next_run() is None  # everything went out: nothing to send
    later = sealed_ticket(2000)

    # The visit its notice brings works the time out again: the first minute once the AEAT's 60 s are over.
    scheduler.refresh(worker, scope=A, active=VERIFACTU)
    due = scheduler.next_after(EVERY_MINUTE, SendControl.objects.get().next_send_at - dt.timedelta(microseconds=1))
    assert next_run() == due

    # A minute inside the wait does not even run the task.
    assert visit(due - dt.timedelta(minutes=1)) == []
    assert aeat.call_count == 1

    monkeypatch.setattr(timezone, "now", lambda: due)
    assert visit(due) == [QUEUE]
    assert aeat.call_count == 2
    later.refresh_from_db()
    assert later.status == "accepted"
    assert next_run() is None


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("committed_factory_data")
def test_a_ticket_whose_own_sending_was_lost_reaches_the_aeat_at_the_next_minute_by_the_workers_visits_alone(
    hub_a, worker_visits, aeat, settings, monkeypatch
):
    """The worker's visits as they run (``base.hub_visits``), on real databases and a real LISTEN: with nothing to
    send the queue's task keeps no time and the minute wakes nobody; the ticket's notice brings a visit that works the
    time out, and the minute after its sealing the visit sends it."""
    settings.VERIFACTU_GATEWAY_URL = URL
    start = timezone.now()
    worker_visits.serve(start)
    assert next_run() is None

    with sendings_lost(monkeypatch):
        record = sealed_ticket()
    minute = scheduler.next_after(EVERY_MINUTE, record.next_attempt_at - dt.timedelta(microseconds=1))
    deadline = time.monotonic() + 3
    while next_run() is None and time.monotonic() < deadline:
        worker_visits.serve(start)  # the notice takes a moment to reach the LISTEN
        time.sleep(0.05)
    assert next_run() == minute
    assert aeat.call_count == 0

    worker_visits.serve(minute)

    record.refresh_from_db()
    assert (aeat.call_count, record.status) == (1, "accepted")
    assert next_run() is None
