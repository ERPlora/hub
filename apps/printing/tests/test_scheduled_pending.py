"""When the prune of the queue has something to do (PRINTING-F20).

The task ``prune`` names, as its ``pending``, ``printing.job.next_prune``: 30 days after the oldest job that ended
(printed, cancelled, failed, or unknown since a device last took it), the same jobs the prune takes; none when no job
ended. So the worker never enters the business for it while the queue holds nothing to forget, and comes at the first
hour after a job is 30 days old. Ending a job records its event, whose notice brings the visit that works the time out
again.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.context import system_context

from apps.printing.models import PrintJob
from apps.printing.tests.conftest import A, HUB_DB, ctx_for, enqueue, printer, run
from apps.printing.tests.test_services import events
from base import scheduler
from base.models.scheduler import TaskSchedule

pytestmark = HUB_DB

NEXT_PRUNE = "printing.job.next_prune"
TASK = "printing.prune"
CRON = "23 * * * *"
PRINTING = frozenset({"printing"})
NOW = dt.datetime(2026, 11, 19, 10, 0, tzinfo=dt.UTC)
DAY = dt.timedelta(days=1)
#: The column each ending stamps; an unknown job ended when a device last took it.
STAMP = {"done": "printed_at", "cancelled": "cancelled_at", "failed": "failed_at", "unknown": "sent_at"}


@pytest.fixture
def clock(monkeypatch):
    """Freezes ``timezone.now`` at ``NOW``; ``clock.at(moment)`` moves it."""

    class Clock:
        now = NOW

        def at(self, moment: dt.datetime) -> None:
            self.now = moment

    frozen = Clock()
    monkeypatch.setattr(timezone, "now", lambda: frozen.now)
    return frozen


@pytest.fixture
def worker(monkeypatch, clock):
    """Printing's task, scheduled as the worker does at ``NOW``."""
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)
    scheduler.sync(NOW, declared=[task for task in scheduler.tasks() if task.app_label == "printing"])
    return clock


def first() -> dt.datetime | None:
    return run(NEXT_PRUNE, {}, system_context(A)).at


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="printing", name="prune").next_run


def ended(status: str, ago: dt.timedelta) -> PrintJob:
    """A job of the queue in ``status``, ended ``ago`` before ``NOW`` (or, still waiting, queued then)."""
    when = NOW - ago
    job = PrintJob.objects.get(pk=enqueue(source_ref=f"{status}-{ago.total_seconds()}").job.id)
    stamp = {STAMP[status]: when} if status in STAMP else {}
    PrintJob.objects.filter(pk=job.pk).update(status=status, created_at=when - dt.timedelta(minutes=5), **stamp)
    return job


def test_the_prune_of_the_queue_says_when_it_has_work():
    (task,) = [task for task in scheduler.tasks() if task.app_label == "printing"]

    assert (task.name, task.cron, task.pending) == ("prune", CRON, NEXT_PRUNE)


def test_only_the_system_reads_when_it_has_work():
    from live.operations import get

    op = get(NEXT_PRUNE)

    assert (op.kind, op.expose_api, op.permission) == ("query", False, "printing.system")
    assert not ctx_for("hub_owner").has(op.permission)


def test_with_no_job_ended_it_says_no_time_and_the_task_has_no_next_run(worker):
    printer("Till")
    ended("pending", 60 * DAY)
    ended("sent", 60 * DAY)

    assert first() is None
    scheduler.refresh(NOW, scope=A, active=PRINTING)
    assert next_run() is None


@pytest.mark.parametrize("status", ["done", "cancelled", "failed", "unknown"])
def test_30_days_after_the_oldest_job_that_ended(clock, status):
    printer("Till")
    ended("done", 3 * DAY)
    ended(status, 10 * DAY)
    ended("pending", 90 * DAY)  # still waiting: never forgotten

    assert first() == NOW - 10 * DAY + 30 * DAY


def test_an_unknown_job_counts_from_when_a_device_last_took_it(clock):
    printer("Till")
    job = PrintJob.objects.get(pk=enqueue().job.id)
    PrintJob.objects.filter(pk=job.pk).update(status="unknown", created_at=NOW - 40 * DAY, sent_at=NOW - 20 * DAY)

    assert first() == NOW + 10 * DAY


def test_once_the_job_is_retried_it_says_no_time_again(clock):
    printer("Till")
    job = ended("failed", 2 * DAY)
    assert first() == NOW + 28 * DAY

    run("printing.job.retry", {"job_id": str(job.id)})
    assert first() is None


def test_a_cancelled_job_is_forgotten_at_the_first_hour_30_days_after_and_then_none_waits(worker):
    printer("Till")
    queued = enqueue().job
    run("printing.job.cancel", {"job_id": str(queued.id)})
    # Cancelling it records its event: its notice brings the visit that works the time out again.
    assert events("printing.job.cancelled") == [{"id": str(queued.id)}]

    scheduler.refresh(NOW, scope=A, active=PRINTING)
    due = scheduler.next_after(CRON, NOW + 30 * DAY)
    assert next_run() == due

    worker.at(due)
    assert scheduler.run_due(due, scope=A, active=PRINTING) == [TASK]

    assert not PrintJob.objects.filter(pk=queued.id).exists()
    assert events("printing.job.pruned") == [{"count": 1}]
    assert next_run() is None
