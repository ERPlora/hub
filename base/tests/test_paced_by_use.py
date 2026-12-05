"""A scheduled task that keeps to the business's use (``paced_by_use``): while the business is active (someone used it in
the last ``ACTIVE_WINDOW``, a week) it runs at its own time, and while it is not it waits for the worker's check of every
hour instead of waking the business.

The declaration (``base.scheduler``), what the open business has next (``base.queries.due_work``) and when the worker
comes back to it (``base.hub_visits``).
"""

import datetime as dt
import types

import pytest
from django.utils import timezone

from base import hub_visits, scheduler
from base.models.scheduler import TaskSchedule
from base.queries import due_work
from base.tenancy.context import use_hub
from base.tenancy.tests import hubs

NOW = dt.datetime(2026, 11, 19, 10, 0, 40, tzinfo=dt.UTC)


def entry(**changes) -> dict:
    return {
        "name": "process_queue",
        "operation": "verifactu.contingency.process",
        "cron": "* * * * *",
        "catch_up": "collapse",
        **changes,
    }


def errors_of(*entries) -> list[str]:
    config = types.SimpleNamespace(label="verifactu", scheduled_tasks=list(entries))
    return [error.id for error in scheduler.scheduled_task_errors([config])]


def test_a_task_may_declare_that_it_keeps_to_the_businesss_use():
    assert errors_of(entry(paced_by_use=True)) == []


def test_the_paced_tasks_are_known_by_app_and_name(monkeypatch):
    config = types.SimpleNamespace(
        label="verifactu",
        scheduled_tasks=[entry(paced_by_use=True), entry(name="prune", cron="0 3 * * *")],
    )
    monkeypatch.setattr(scheduler, "all_live_app_configs", lambda: [config])

    assert [task.paced_by_use for task in scheduler.tasks()] == [True, False]
    assert scheduler.paced_by_use() == frozenset({("verifactu", "process_queue")})


@pytest.mark.django_db(databases=hubs.HUB_DATABASES)
def test_a_paced_task_is_told_apart_from_the_tasks_that_wake_the_business(hub_a):
    now = timezone.now()
    with use_hub(hub_a):
        TaskSchedule.objects.create(
            app_label="verifactu", name="process_queue", operation="v.x.run", cron="* * * * *", next_run=now
        )
        TaskSchedule.objects.create(
            app_label="verifactu", name="prune", operation="v.x.run", cron="* * * * *", next_run=now + dt.timedelta(hours=3)
        )

        due = due_work.next_due(frozenset({"verifactu"}), paced=frozenset({("verifactu", "process_queue")}))

    assert due == due_work.DueWork(task_at=now + dt.timedelta(hours=3), delivery_at=None, paced_at=now)


@pytest.mark.django_db(databases=hubs.HUB_DATABASES)
def test_without_paced_tasks_every_task_wakes_the_business(hub_a):
    now = timezone.now()
    with use_hub(hub_a):
        TaskSchedule.objects.create(
            app_label="verifactu", name="process_queue", operation="v.x.run", cron="* * * * *", next_run=now
        )
        assert due_work.next_due(frozenset({"verifactu"})) == due_work.DueWork(task_at=now, delivery_at=None)


def test_a_paced_task_due_soon_waits_for_the_hourly_check_of_a_business_nobody_used_this_week():
    due = due_work.DueWork(task_at=None, delivery_at=None, paced_at=NOW + dt.timedelta(minutes=5))

    assert hub_visits._next_visit(due, NOW, in_use=False, active=False) == NOW + hub_visits.CHECK_IDLE


def test_a_paced_task_brings_the_worker_at_its_time_to_a_business_used_this_week_though_not_now():
    due = due_work.DueWork(task_at=None, delivery_at=None, paced_at=NOW + dt.timedelta(minutes=5))

    assert hub_visits._next_visit(due, NOW, in_use=False, active=True) == NOW + dt.timedelta(minutes=5)


def test_a_paced_task_brings_the_worker_at_its_time_while_the_business_is_in_use():
    due = due_work.DueWork(task_at=None, delivery_at=None, paced_at=NOW + dt.timedelta(seconds=20))

    assert hub_visits._next_visit(due, NOW, in_use=True, active=True) == NOW + dt.timedelta(seconds=20)


def test_the_other_tasks_still_wake_a_business_nobody_used_this_week():
    due = due_work.DueWork(
        task_at=NOW + dt.timedelta(minutes=3), delivery_at=None, paced_at=NOW + dt.timedelta(minutes=1)
    )

    assert hub_visits._next_visit(due, NOW, in_use=False, active=False) == NOW + dt.timedelta(minutes=3)
