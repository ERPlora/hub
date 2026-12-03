"""The worker enters a business for a task that runs on demand (``pending``) only when that task has work there
(``base.hub_visits``, ``base.scheduler.refresh``).

Automations' tasks of every minute (its schedules, its waits and its questions) keep no time in a business with nothing
for them to do, so the minute that comes wakes nobody; an automation turned on with a date sends its notice, the visit
it brings works out the time again, and the worker knows to come back at that minute.

Real databases: the session's two hubs, committed, and a real LISTEN on control's.
"""

import datetime as dt
import time

import pytest
from django.utils import timezone
from live.context import OperationContext, Scope
from live.operations import get as get_operation

from base import scheduler
from base.models.activation import AppActivation
from base.models.scheduler import TaskSchedule
from base.tenancy.context import use_hub
from base.tenancy.tests import hubs
from control.models.hubs import Hub

pytestmark = [pytest.mark.django_db(transaction=True, databases=hubs.HUB_DATABASES)]

#: A moment 20 s before a minute: a task of every minute would be due 20 s after it, long before its check.
BEFORE_A_MINUTE = dt.datetime(2026, 11, 19, 10, 0, 40, tzinfo=dt.UTC)
TICK = dt.timedelta(seconds=5)
EVERY_MINUTE = "* * * * *"


def fresh(hub: Hub) -> Hub:
    return Hub.objects.select_related("cluster").get(pk=hub.pk)


def only_automations_with_tasks(hub: Hub) -> None:
    """Every app with scheduled tasks turned off in ``hub`` but Automations."""
    others = {task.app_label for task in scheduler.tasks()} - {"flow"}
    with use_hub(fresh(hub)):
        AppActivation.objects.filter(host=hub.slug, app__in=list(others)).update(state="off")


def as_the_owner(hub: Hub, name: str, data: dict):
    operation = get_operation(name)
    ctx = OperationContext(scope=Scope("host", hub.slug), actor="owner", permissions=frozenset({"*"}))
    with use_hub(fresh(hub)):
        return operation(ctx, operation.input.model_validate(data))


def fire_due_next_run(hub: Hub) -> dt.datetime | None:
    with use_hub(fresh(hub)):
        return TaskSchedule.objects.get(app_label="flow", name="fire_due").next_run


def test_a_business_with_nothing_for_its_automations_is_not_entered_when_their_minute_comes(
    hub_a, hub_b, worker_visits
):
    only_automations_with_tasks(hub_a)
    worker_visits.serve(BEFORE_A_MINUTE)

    with hubs.watched() as sent:
        for step in range(1, 12):  # the minute comes 20 s in, before its check
            worker_visits.serve(BEFORE_A_MINUTE + TICK * step)

    assert hubs.HUB_A_ALIAS not in sent
    with use_hub(fresh(hub_a)):
        times = dict(TaskSchedule.objects.filter(app_label="flow", cron=EVERY_MINUTE).values_list("name", "next_run"))
    assert times == {"fire_due": None, "resume_due": None, "expire_questions": None}


def test_an_automation_turned_on_with_a_date_brings_the_worker_back_at_its_minute(hub_a, hub_b, worker_visits):
    only_automations_with_tasks(hub_a)
    start = timezone.now()
    worker_visits.serve(start)
    assert fire_due_next_run(hub_a) is None
    when = start + dt.timedelta(minutes=3, seconds=30)

    created = as_the_owner(
        hub_a, "flow.flow.create", {"name": "Call back", "trigger": {"kind": "at", "at": when.isoformat()}}
    )
    as_the_owner(hub_a, "flow.flow.set_enabled", {"id": str(created.id), "enabled": True})

    minute = scheduler.next_after(EVERY_MINUTE, when - dt.timedelta(microseconds=1))
    deadline = timezone.now() + dt.timedelta(seconds=3)
    while fire_due_next_run(hub_a) is None and timezone.now() < deadline:
        worker_visits.serve(start + TICK)  # the notice takes a moment to reach the LISTEN
        time.sleep(0.05)
    assert fire_due_next_run(hub_a) == minute
