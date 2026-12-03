"""When the expiry of the sessions held at the till has something to do (SERVICE-F25).

The task ``expire_session_holds`` names, as its ``pending``, ``service.session.next_expiry``: the earliest deadline
among the sessions still held, the same sessions the expiry takes; none when no session is held. So the worker never
enters the business for it while nothing is held, and comes at the first hour after a hold's day ends. Holding a
session records its event, whose notice brings the visit that works the time out again.
"""

import datetime as dt
import uuid

import pytest
from django.utils import timezone
from live.context import system_context
from live.operations import get

from apps.service.models.grants import Redemption
from base import scheduler
from base.models.scheduler import TaskSchedule

from .conftest import (
    HUB_DB,
    A,
    ctx_for,
    events,
    make_customer,
    make_grant,
    make_package,
    make_redemption,
    make_service,
    make_tax,
    run,
)

pytestmark = HUB_DB

NEXT_EXPIRY = "service.session.next_expiry"
TASK = "service.expire_session_holds"
CRON = "0 * * * *"
SERVICES = frozenset({"service"})
NOW = dt.datetime(2026, 11, 19, 10, 20, tzinfo=dt.UTC)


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
    """Services' task, scheduled as the worker does at ``NOW``."""
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)
    scheduler.sync(NOW, declared=[task for task in scheduler.tasks() if task.app_label == "service"])
    return clock


@pytest.fixture
def voucher(clock):
    cut = make_service("Cut", tax=make_tax())
    return make_grant(make_package("Bono", [cut], max_uses=9), make_customer("Lucía Pérez")), cut


def first() -> dt.datetime | None:
    op = get(NEXT_EXPIRY)
    return op(system_context(A), op.input()).at


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="service", name="expire_session_holds").next_run


def session(voucher, status: str, hold_until: dt.datetime | None = None) -> Redemption:
    grant, cut = voucher
    return make_redemption(grant, cut, status=status, order_line_id=uuid.uuid7(), hold_until=hold_until)


def test_the_expiry_of_the_holds_says_when_it_has_work():
    (task,) = [task for task in scheduler.tasks() if task.app_label == "service"]

    assert (task.name, task.cron, task.pending) == ("expire_session_holds", CRON, NEXT_EXPIRY)


def test_only_the_system_reads_when_it_has_work():
    op = get(NEXT_EXPIRY)

    assert (op.kind, op.expose_api, op.permission) == ("query", False, "service.system")
    assert not ctx_for("hub_owner").has(op.permission)


def test_with_no_session_held_it_says_no_time_and_the_task_has_no_next_run(worker, voucher):
    session(voucher, "consumed")
    session(voucher, "released", NOW + dt.timedelta(hours=3))
    session(voucher, "expired", NOW - dt.timedelta(hours=3))

    assert first() is None
    scheduler.refresh(NOW, scope=A, active=SERVICES)
    assert next_run() is None


def test_the_earliest_deadline_of_a_session_held_even_one_already_past(voucher):
    session(voucher, "held", NOW + dt.timedelta(hours=20))
    session(voucher, "held", NOW + dt.timedelta(hours=6))
    session(voucher, "released", NOW + dt.timedelta(hours=1))
    assert first() == NOW + dt.timedelta(hours=6)

    session(voucher, "held", NOW - dt.timedelta(minutes=30))
    assert first() == NOW - dt.timedelta(minutes=30)


def test_once_the_session_is_released_it_says_no_time_again(voucher):
    grant, cut = voucher
    held = run(
        "service.session.hold",
        {"grant_id": str(grant.id), "service_id": str(cut.id), "order_line_id": str(uuid.uuid7())},
        role="hub_employee",
    )
    assert first() == NOW + dt.timedelta(days=1)

    run("service.session.release", {"id": str(held.id)}, role="hub_employee")
    assert first() is None


def test_a_session_held_expires_at_the_first_hour_after_its_day_and_then_none_waits(worker, voucher):
    grant, cut = voucher
    held = run(
        "service.session.hold",
        {"grant_id": str(grant.id), "service_id": str(cut.id), "order_line_id": str(uuid.uuid7())},
        role="hub_employee",
    )
    # Holding it records its event: its notice brings the visit that works the time out again.
    assert events()[-1] == "service.session.reserved"

    scheduler.refresh(NOW, scope=A, active=SERVICES)
    due = scheduler.next_after(CRON, NOW + dt.timedelta(days=1))
    assert next_run() == due

    worker.at(due)
    assert scheduler.run_due(due, scope=A, active=SERVICES) == [TASK]

    assert Redemption.objects.get(pk=held.id).status == Redemption.Status.EXPIRED
    assert events()[-1] == "service.session.expired"
    assert next_run() is None
