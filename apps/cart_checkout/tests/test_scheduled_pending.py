"""When the expiry of overdue carts has something to do (CART_CHECKOUT-F07).

The task ``expire_overdue_carts`` names, as its ``pending``, ``cart_checkout.cart.next_expiry``: the earliest expiry
among the carts still active, not deleted and with an expiry, the same carts the expiry takes; none when no cart
expires. So the worker never enters the business for it while no cart is waiting to expire, and comes at the first
quarter of an hour after one does. Creating a cart records its event, whose notice brings the visit that works the
time out again.
"""

import datetime as dt

import pytest
from live.context import system_context
from live.operations import get

from apps.cart_checkout import events as E
from apps.cart_checkout.models import Cart
from base import scheduler
from base.models.scheduler import TaskSchedule

from .conftest import HUB_DB, NOW, A, events, make_cart, run

pytestmark = HUB_DB

NEXT_EXPIRY = "cart_checkout.cart.next_expiry"
TASK = "cart_checkout.expire_overdue_carts"
CARTS = frozenset({"cart_checkout"})


def first() -> dt.datetime | None:
    op = get(NEXT_EXPIRY)
    return op(system_context(A), op.input()).at


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="cart_checkout", name="expire_overdue_carts").next_run


def later(minutes: int) -> dt.datetime:
    return NOW + dt.timedelta(minutes=minutes)


@pytest.fixture
def worker(monkeypatch, clock):
    """Cart & Checkout's task, scheduled as the worker does at 08:00 UTC."""
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)
    scheduler.sync(NOW, declared=[task for task in scheduler.tasks() if task.app_label == "cart_checkout"])
    return clock


def test_the_expiry_of_overdue_carts_says_when_it_has_work():
    (task,) = [task for task in scheduler.tasks() if task.app_label == "cart_checkout"]

    assert (task.name, task.cron, task.pending) == ("expire_overdue_carts", "*/15 * * * *", NEXT_EXPIRY)


def test_with_no_cart_to_expire_it_says_no_time_and_the_task_has_no_next_run(worker):
    make_cart("sess_never")
    make_cart("sess_abandoned", status=Cart.Status.ABANDONED, expires_at=later(5))
    make_cart("sess_expired", status=Cart.Status.EXPIRED, expires_at=later(-5))
    make_cart("sess_deleted", expires_at=later(5), deleted_at=NOW)

    assert first() is None
    scheduler.refresh(NOW, scope=A, active=CARTS)
    assert next_run() is None


def test_the_earliest_expiry_of_an_active_cart_even_one_already_past():
    make_cart("sess_later", expires_at=later(120))
    make_cart("sess_soon", expires_at=later(40))
    make_cart("sess_abandoned", status=Cart.Status.ABANDONED, expires_at=later(1))
    make_cart("sess_deleted", expires_at=later(2), deleted_at=NOW)
    assert first() == later(40)

    make_cart("sess_overdue", expires_at=later(-30))
    assert first() == later(-30)


def test_once_the_cart_is_abandoned_it_says_no_time_again(clock):
    run("cart_checkout.cart.create", {"session_token": "sess_1", "expires_at": later(30).isoformat()})
    assert first() == later(30)

    run("cart_checkout.cart.mark_abandoned", {"session_token": "sess_1"})
    assert first() is None


def test_a_cart_created_with_an_expiry_expires_at_the_first_quarter_after_it(worker):
    expires = later(20) + dt.timedelta(seconds=30)
    run("cart_checkout.cart.create", {"session_token": "sess_1", "expires_at": expires.isoformat()})
    # Creating it records its event: its notice brings the visit that works the time out again.
    assert events() == [E.CART_CREATED]

    scheduler.refresh(NOW, scope=A, active=CARTS)
    due = later(30)
    assert next_run() == due

    worker.at(due)
    assert scheduler.run_due(due, scope=A, active=CARTS) == [TASK]

    assert Cart.objects.get(session_token="sess_1").status == Cart.Status.EXPIRED
    assert events() == [E.CART_CREATED, E.CART_EXPIRED]
    assert next_run() is None
