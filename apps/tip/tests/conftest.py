"""Fixtures of the tips tests: contexts per role and scope, and the real apps a tip goes with (sales charged, voided and
refunded by Sales, sessions opened by Cash register, people made by Staff).

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it.
Nothing of another app is made by hand: it goes through that app's own operations.
"""

import dataclasses
import datetime as dt
import time

import pytest
from django.utils import timezone
from live.context import system_context

from apps.sale.models.payment_methods import PaymentMethod

from apps.cash_register.tests.conftest import (
    HUB_DB,
    HUB_DB_COMMITTED,
    A,
    B,
    charge,
    coffee,
    ctx_for,
    in_business_a,
    make_user,
    open_session,
    refund,
    run,
    void,
)
from apps.sale.tests.conftest import db_dsn

__all__ = [
    "B", "HUB_DB", "HUB_DB_COMMITTED", "charge", "coffee", "ctx_for", "db_dsn", "in_business_a", "make_user", "open_session",
    "refund", "run", "void",
]

CARD = [{"method": "card"}]

#: Where Django's clock starts: noon in Madrid, and half past midnight there while UTC is still on the day before.
INSTANTS = {"noon": "2026-12-02T11:00", "past-midnight-local": "2026-12-02T23:30"}
#: A test about where a business day begins runs at both instants; every other one at noon.
AT_BOTH_INSTANTS = pytest.mark.parametrize("clock", list(INSTANTS.values()), ids=list(INSTANTS), indirect=True)


def _run_from(monkeypatch, text: str) -> dt.datetime:
    start = dt.datetime.fromisoformat(text).replace(tzinfo=dt.UTC)
    started = time.monotonic()
    monkeypatch.setattr(timezone, "now", lambda: start + dt.timedelta(seconds=time.monotonic() - started))
    return start


@pytest.fixture(autouse=True)
def clock(request, monkeypatch) -> dt.datetime:
    """Django's clock, set before the test's other fixtures and running on from there: a test reads one business day
    from its fixtures to its end, whatever the time on the computer, and what it does later is still later."""
    return _run_from(monkeypatch, getattr(request, "param", INSTANTS["noon"]))


@pytest.fixture
def clock_to(clock, monkeypatch):
    """Moves Django's clock forward to an instant in UTC («2026-12-02T23:30»), running on from there: a test that
    follows a working day through the night."""
    return lambda text: _run_from(monkeypatch, text)


def member(first_name: str = "Bea", **more):
    """A member of the team, made by Staff."""
    return run("staff.member.create", {"first_name": first_name, "last_name": "Ruiz", **more}, system_context(A))


def as_user(user, role: str = "hub_employee"):
    """The context of ``user`` (made by ``make_user``) with what ``role`` may do."""
    return dataclasses.replace(ctx_for(role), actor=user)


def add_tip(amount: int = 200, method: str = "card", ctx=None, **more):
    """A tip of ``amount`` cents recorded by Tips."""
    return run("tip.tip.add", {"amount": amount, "method": method, **more}, ctx)


def with_cash(ctx=None):
    """The business of ``ctx`` with an active cash payment method, made by Sales when another test left it none: what
    a tip to the pool is in."""
    if not PaymentMethod.objects.filter(type=PaymentMethod.Type.CASH, is_active=True).exists():
        run("sale.payment_method.create", {"name": "Cash", "type": "cash"}, ctx)
