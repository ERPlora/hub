"""Declaring the cash tips received in hand during today's working day (TIP-F07): one declaration per working day, the
last one counts, and it never enters the drawer."""

import datetime as dt

import pytest
from django.utils import timezone
from live.errors import Conflict
from live.outbox import OutboxEvent
from pydantic import ValidationError

from apps.attendance.models import Record
from apps.cash_register.models import Movement
from apps.tip.models import Declaration
from apps.tip.queries.days import business_today, day_start
from base import activation
from base.tenancy.context import use_hub

from .conftest import B, HUB_DB, as_user, ctx_for, member, run

pytestmark = HUB_DB


@pytest.fixture
def bea(make_user):
    """Bea's own user, an employee, linked to her record of the team."""
    person = member("Bea")
    user = make_user("bea", role="hub_employee")
    run("staff.member.update", {"id": str(person.id), "user_id": str(user.person.pk)})
    return {"member": person, "ctx": as_user(user)}


def declare(ctx, amount: int):
    return run("tip.declaration.add", {"amount": amount}, ctx)


def test_the_cash_tips_of_today_s_working_day_are_declared_and_never_enter_the_drawer(bea):
    shift = run("attendance.record.clock_in", {"member_id": str(bea["member"].id)})
    declared = declare(bea["ctx"], 1500)
    assert (declared.member_id, declared.member_name, declared.shift_id) == (bea["member"].id, "Bea Ruiz", shift.id)
    assert (declared.day, declared.amount) == (business_today(), 1500)
    assert Movement.objects.count() == 0
    payloads = [event.payload for event in OutboxEvent.objects.filter(name="tip.declaration.added")]
    assert payloads == [
        {
            "declaration_id": str(declared.id),
            "member_id": str(bea["member"].id),
            "shift_id": str(shift.id),
            "day": business_today().isoformat(),
            "amount": 1500,
            "before": None,
        }
    ]


def test_declaring_again_in_the_same_working_day_keeps_the_last_and_a_new_one_its_own(bea):
    run("attendance.record.clock_in", {"member_id": str(bea["member"].id)})
    first = declare(bea["ctx"], 1500)
    again = declare(bea["ctx"], 0)
    assert (again.id, again.amount) == (first.id, 0)
    assert OutboxEvent.objects.filter(name="tip.declaration.added").last().payload["before"] == {"amount": 1500}
    run("attendance.record.clock_out", {"member_id": str(bea["member"].id)})
    run("attendance.record.clock_in", {"member_id": str(bea["member"].id)})
    dinner = declare(bea["ctx"], 700)
    assert dinner.id != first.id
    assert sorted(Declaration.objects.values_list("amount", flat=True)) == [0, 700]


def test_a_working_day_clocked_in_the_evening_before_and_still_open_takes_the_declaration(bea):
    shift = run("attendance.record.clock_in", {"member_id": str(bea["member"].id)})
    evening = day_start(business_today()) - dt.timedelta(hours=3)
    Record.objects.filter(pk=shift.id).update(work_date=business_today() - dt.timedelta(days=1), clock_in_at=evening)
    declared = declare(bea["ctx"], 400)
    assert (declared.shift_id, declared.day) == (shift.id, business_today() - dt.timedelta(days=1))


def test_without_a_working_day_today_nothing_is_declared(bea):
    with pytest.raises(Conflict) as refused:
        declare(bea["ctx"], 1500)
    assert (refused.value.code, str(refused.value)) == ("tip.no_shift_today", "You have no clocked working day today.")
    shift = run("attendance.record.clock_in", {"member_id": str(bea["member"].id)})
    Record.objects.filter(pk=shift.id).update(
        work_date=business_today() - dt.timedelta(days=1),
        clock_in_at=timezone.now() - dt.timedelta(days=1),
        clock_out_at=timezone.now() - dt.timedelta(hours=20),
        status=Record.Status.CLOSED,
    )
    with pytest.raises(Conflict):
        declare(bea["ctx"], 1500)
    assert Declaration.objects.count() == 0


def test_without_time_clock_or_a_record_of_the_team_nothing_is_declared(bea, make_user, monkeypatch):
    with pytest.raises(Conflict) as unlinked:
        declare(as_user(make_user("eva", role="hub_employee")), 1500)
    assert unlinked.value.code == "tip.member_not_linked"
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"attendance"}))
    with pytest.raises(Conflict) as off:
        declare(bea["ctx"], 1500)
    assert (off.value.code, str(off.value)) == (
        "tip.attendance_off",
        "Time clock is not on: the distribution comes from the clocked working days.",
    )


def test_a_negative_amount_is_refused_by_its_field():
    with pytest.raises(ValidationError) as refused:
        run("tip.declaration.add", {"amount": -1})
    assert [error["loc"] for error in refused.value.errors()] == [("amount",)]


def test_a_declaration_in_one_business_is_never_another_s(bea, hub_b):
    run("attendance.record.clock_in", {"member_id": str(bea["member"].id)})
    declare(bea["ctx"], 1500)
    with use_hub(hub_b):
        assert Declaration.objects.count() == 0
        with pytest.raises(Conflict) as unlinked:
            declare(ctx_for("hub_employee", scope=B), 1500)
        assert unlinked.value.code == "tip.member_not_linked"
    assert Declaration.objects.count() == 1
