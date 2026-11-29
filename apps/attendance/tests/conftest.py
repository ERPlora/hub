"""Fixtures of the attendance tests: contexts per role and scope, users with a role on a host, staff
members linked to them (the real staff app, never a double), a frozen clock, and working days and corrections
written straight in the table.

Every test with the database runs as production does: inside business A's own database (``hub_a``, entered by
``in_business_a``). Business B (``hub_b``) has its own database beside it; a test of B asks for ``hub_b`` and enters it."""

import datetime as dt

import pytest
from django.contrib.auth import get_user_model
from django.utils import timezone
from live.context import OperationContext, Scope
from live.errors import Conflict
from live.meta import all_live_app_configs, permissions_for_role
from live.models import OutboxEvent
from live.operations import get

from apps.attendance.models import Break, Correction, Record
from apps.flow.tests.test_relay import worker_loop
from apps.invoice.tests.conftest import catalog_of, in_hubs
from apps.staff.models import Member
from apps.staff.tests.conftest import english
from apps.staff.tests.test_integration_home import listen
from base.models import Membership
from base.queries.people import team_name
from base.services.sessions import ensure_hub_user
from base.tenancy.tests.business import (
    HOST,
    HUB_DB,
    HUB_DB_COMMITTED,
    A,
    B,
    in_business_a,
)
from base.tenancy.tests.concurrency import hub_staff, plan_with_room

#: The scopes, marks and fixtures of the businesses' own databases (the platform staff with business A chosen in the
#: Hub admin, business A on a plan with room for several sessions, one tick of the worker's real loop over every
#: business), the assistant's catalogue of a person of business A, every test in English and a listener of the live
#: notices, that these tests take from here.
__all__ = [
    "HOST", "HUB_DB", "HUB_DB_COMMITTED", "A", "B", "catalog_of", "english", "hub_staff", "in_business_a", "in_hubs",
    "listen", "plan_with_room", "worker_loop",
]


def ctx_for(
    role: str = "hub_admin",
    scope: Scope = A,
    actor: object = "tester",
    permissions: set[str] | None = None,
) -> OperationContext:
    """The context a caller with ``role`` on ``scope`` gets (permissions from the apps' AppConfig).

    ``actor`` is the user who clocks; ``permissions`` replaces the role's for a combination no role has.
    """
    if permissions is None:
        permissions = permissions_for_role(all_live_app_configs(), role)
    return OperationContext(scope=scope, actor=actor, permissions=permissions)


def run(name: str, data, ctx: OperationContext | None = None):
    """Runs the operation ``name`` with ``data`` (a dict or its input schema) as ``ctx`` (an admin by default)."""
    op = get(name)
    payload = (
        data if isinstance(data, op.input) else op.input.model_validate(data or {})
    )
    return op(ctx or ctx_for(), payload)


@pytest.fixture
def make_user(db):
    def make(
        username: str = "ana",
        *,
        host: str | None = A.key,
        role: str = Membership.Role.EMPLOYEE,
        first_name: str = "",
        last_name: str = "",
    ):
        user = get_user_model().objects.create_user(
            username=username, password="pw", first_name=first_name, last_name=last_name
        )
        if host is not None:
            Membership.objects.create(user=user, host=host, role=role)
        # Who they are in the business's database, as their entry makes it: what a record hangs from.
        user.person = ensure_hub_user(user)
        return user

    return make


def make_member(first_name: str = "Ana", last_name: str = "López", **fields) -> Member:
    return Member.objects.create(first_name=first_name, last_name=last_name, **fields)


@pytest.fixture
def person(make_user):
    """A user with a staff record linked to it, and that user's context: who clocks in the tests."""

    def make(
        first_name: str = "Ana",
        last_name: str = "López",
        *,
        role: str = Membership.Role.EMPLOYEE,
        scope: Scope = A,
        **member_fields,
    ):
        user = make_user(
            f"{first_name.lower()}.{last_name.lower()}",
            host=scope.key,
            role=role,
            first_name=first_name,
            last_name=last_name,
        )
        member = make_member(first_name, last_name, user=user.person, **member_fields)
        return member, ctx_for(role, scope=scope, actor=user)

    return make


@pytest.fixture
def clock(monkeypatch):
    """Freezes ``timezone.now()`` at an instant (an aware datetime or ``"YYYY-MM-DDTHH:MM"`` in UTC)."""

    def freeze(instant):
        if isinstance(instant, str):
            instant = dt.datetime.fromisoformat(instant).replace(tzinfo=dt.UTC)
        monkeypatch.setattr(timezone, "now", lambda: instant)
        return instant

    return freeze


def utc(text: str) -> dt.datetime:
    """``"2026-10-06T08:00"`` → that instant in UTC."""
    return dt.datetime.fromisoformat(text).replace(tzinfo=dt.UTC)


NOW = "2026-10-06T10:30"  # 12:30 in Madrid (UTC+2 in October)


def day(
    member, clock_in, clock_out=None, *, status=None, breaks=(), **fields
) -> Record:
    """A working day straight in the table: times in UTC, ``breaks`` as ``(start, end or None)``."""
    start = utc(clock_in)
    record = Record.objects.create(
        member=member,
        clock_in_at=start,
        clock_out_at=utc(clock_out) if clock_out else None,
        status=status or ("closed" if clock_out else "open"),
        work_date=timezone.localdate(start),
        **fields,
    )
    for begin, end in breaks:
        Break.objects.create(
            record=record, started_at=utc(begin), ended_at=utc(end) if end else None
        )
    return record


def correction(record, reason="Forgot to clock out", by=None, at=None) -> Correction:
    trail = Correction.objects.create(
        record=record,
        old_clock_in_at=record.clock_in_at,
        old_clock_out_at=record.clock_out_at,
        old_status=record.status,
        new_clock_in_at=record.clock_in_at,
        new_clock_out_at=record.clock_out_at,
        new_status=record.status,
        reason=reason,
        created_by=None if by is None else by.person,
        is_system=by is None,
        created_by_name=team_name(None if by is None else by.person),
    )
    if at:
        Correction.objects.filter(pk=trail.pk).update(created_at=utc(at))
    return trail


WORKPLACE = (40.4168, -3.7038)  # Puerta del Sol
NEAR = (40.4173, -3.7038)  # 55 m north
FAR = (40.4245, -3.7038)  # 855 m north


def outbox(prefix: str = "attendance.") -> list[tuple[str, dict]]:
    return [
        (e.name, e.payload)
        for e in OutboxEvent.objects.filter(name__startswith=prefix).order_by(
            "created_at", "id"
        )
    ]


def names() -> list[str]:
    return [name for name, _ in outbox()]


def refused(code: str, name: str, data, ctx) -> Conflict:
    before = (
        Record.objects.count(),
        Break.objects.count(),
        Correction.objects.count(),
        len(outbox()),
    )
    with pytest.raises(Conflict) as caught:
        run(name, data, ctx)
    assert caught.value.code == code
    after = (
        Record.objects.count(),
        Break.objects.count(),
        Correction.objects.count(),
        len(outbox()),
    )
    assert after == before, "a refused command left a trace"
    return caught.value


def closed_day(member, start, end) -> Record:
    return Record.objects.create(
        member=member,
        clock_in_at=utc(start),
        clock_out_at=utc(end),
        status="closed",
        work_date=timezone.localdate(utc(start)),
    )
