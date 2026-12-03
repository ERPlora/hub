"""When the emails left half-way have something to do (INVOICE-F26, INVOICE-F34).

The task ``resume_emails`` names, as its ``pending``, ``invoice.email.next_resume``: the first time an email asked for
has waited 2 minutes with nobody taking it, or one being sent has been on its way 10, read from the same emails the
task takes; none with no email queued nor being sent. So the worker never enters the business for it while every email
has ended, and comes when the first one is left stuck. Asking for an email records its event, whose notice brings the
visit that works the time out again.
"""

import datetime as dt

import pytest
from django.core import mail
from django.utils import timezone
from live.context import system_context
from live.models import OutboxEvent
from live.operations import get

from apps.invoice import events
from apps.invoice.models import InvoiceEmail
from apps.invoice.queries.emails import QUEUED_AT_MOST, SENDING_AT_MOST
from apps.invoice.tests.conftest import A, HUB_DB, ctx_for, run
from apps.invoice.tests.emailed import ANA, asked, kept, owner
from apps.invoice.tests.manual import manual
from base import scheduler
from base.models.scheduler import TaskSchedule
from base.tenancy.context import current_alias

__all__ = ["owner"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "owner")]

NEXT = "invoice.email.next_resume"
TASK = "resume_emails"
INVOICE = frozenset({"invoice"})
NOON = dt.datetime(2026, 11, 24, 11, 0, tzinfo=dt.UTC)


def first() -> dt.datetime | None:
    return run(NEXT, {}, system_context(A)).at


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="invoice", name=TASK).next_run


def left(status: str, at: dt.datetime) -> InvoiceEmail:
    """An email asked for whose delivery stopped at ``status`` at ``at``."""
    out = asked(manual(), to=ANA)
    InvoiceEmail.objects.filter(pk=out.id).update(status=status, status_at=at)
    return kept(out)


@pytest.fixture
def worker(monkeypatch):
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)


def test_the_resume_runs_on_demand_at_most_every_five_minutes():
    [task] = [task for task in scheduler.tasks() if task.app_label == "invoice"]

    assert (task.name, task.cron, task.pending) == (TASK, "*/5 * * * *", NEXT)


def test_only_the_system_reads_when_it_has_work():
    op = get(NEXT)

    assert (op.kind, op.expose_api) == ("query", False)
    assert not ctx_for("hub_owner").has(op.permission)


def test_with_no_email_it_says_no_time():
    assert first() is None


@pytest.mark.parametrize("status", ["sent", "failed"])
def test_an_email_that_ended_leaves_no_time(status):
    left(status, NOON)

    assert first() is None


def test_one_nobody_took_has_work_two_minutes_after_it_was_asked_for():
    left("queued", NOON)

    assert first() == NOON + QUEUED_AT_MOST == NOON + dt.timedelta(minutes=2)


def test_one_being_sent_has_work_ten_minutes_after_it_left():
    left("sending", NOON)

    assert first() == NOON + SENDING_AT_MOST == NOON + dt.timedelta(minutes=10)


def test_the_first_of_their_deadlines():
    left("sending", NOON)
    left("queued", NOON + dt.timedelta(minutes=9))
    left("queued", NOON + dt.timedelta(minutes=20))

    assert first() == NOON + dt.timedelta(minutes=10)


def test_with_every_email_ended_the_task_keeps_no_time():
    left("sent", NOON)
    scheduler.sync(NOON)

    scheduler.refresh(NOON, scope=A, active=INVOICE)

    assert next_run() is None


@pytest.mark.usefixtures("worker")
def test_an_email_nobody_took_brings_the_task_and_it_goes_out_then(monkeypatch, django_capture_on_commit_callbacks):
    out = asked(manual(), to=ANA)  # its delivery after the COMMIT never ran
    email = kept(out)
    assert email.status == "queued"
    assert OutboxEvent.objects.filter(name=events.EMAIL_REQUESTED, payload__id=str(email.id)).exists()
    asked_at = email.status_at
    scheduler.sync(asked_at)

    scheduler.refresh(asked_at, scope=A, active=INVOICE)
    due = scheduler.next_after("*/5 * * * *", asked_at + QUEUED_AT_MOST - dt.timedelta(microseconds=1))
    assert next_run() == due

    monkeypatch.setattr(timezone, "now", lambda: due)
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        assert scheduler.run_due(due, scope=A, active=INVOICE) == [f"invoice.{TASK}"]

    assert (len(mail.outbox), kept(out).status) == (1, "sent")
    scheduler.refresh(due, scope=A, active=INVOICE)
    assert next_run() is None
