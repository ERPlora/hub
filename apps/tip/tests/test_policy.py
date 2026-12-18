"""The preview of the day's split (TIP-F10): each person's tips and declared cash, what they hand over and what they
receive under the rules of now, from the day's tips, declarations, sales and clocked working days; nothing is saved."""

import datetime as dt
import uuid

import pytest
from django.utils import timezone
from live.errors import Conflict, PermissionDenied
from live.outbox import OutboxEvent

from apps.attendance.models import Record
from apps.cash_register.models import Movement
from apps.sale.models.sales import Sale
from apps.tip.models import Declaration, Rule, RuleRole, RuleTipOut, Tip
from apps.tip.queries.days import business_today, day_of
from base import activation
from base.tenancy.context import use_hub

from .conftest import CARD, HUB_DB, B, add_tip, as_user, charge, ctx_for, member, open_session, run, void, with_cash

pytestmark = HUB_DB
HOUR = 3600


def preview(ctx=None, **params):
    return run("tip.policy.preview", params, ctx)


def lines(shown) -> list[tuple]:
    return [
        (row.member_name, row.role_name, row.worked_seconds, row.tips, row.declared, row.gives, row.receives, row.total)
        for row in shown.rows
    ]


def clocked(person, hours: int, day: dt.date | None = None):
    """``person``'s closed working day of ``hours`` hours, made by Time clock: ending a minute ago, moved back to ``day``
    when said, and dated as Time clock dates one, by the day of its clock-in."""
    record = run("attendance.record.clock_in", {"member_id": str(person.id)})
    run("attendance.record.clock_out", {"member_id": str(person.id)})
    end = timezone.now() - dt.timedelta(minutes=1) - (business_today() - (day or business_today()))
    start = end - dt.timedelta(hours=hours)
    Record.objects.filter(pk=record.id).update(clock_in_at=start, clock_out_at=end, work_date=day_of(start))
    return record


@pytest.fixture
def team(coffee):
    """Ana and Bea, waiters, and Carlos in the kitchen, four hours clocked each; Ana with a 600 card tip of a sale she
    served, and 300 in cash to the pool."""
    open_session()
    waiter, kitchen = (run("staff.role.create", {"name": name}) for name in ("Waiter", "Kitchen"))
    ana, bea = (member(name, role_id=str(waiter.id)) for name in ("Ana", "Bea"))
    carlos = member("Carlos", role_id=str(kitchen.id))
    for person in (ana, bea, carlos):
        clocked(person, 4)
    sale = charge("10", payments=CARD, staff_id=str(ana.id))
    add_tip(600, "card", sale_id=str(sale.id))
    run("tip.tip.add", {"amount": 300, "pool": True})
    return {"ana": ana, "bea": bea, "carlos": carlos, "sale": sale}


def test_without_rules_each_one_keeps_their_tips_and_the_pool_s_stay_unassigned(team):
    """Nothing is shared, so Time clock is not read: only those with tips of their own are listed."""
    shown = preview()
    assert (shown.day, shown.has_rules) == (business_today(), False)
    assert lines(shown) == [("Ana Ruiz", "Waiter", None, 600, 0, 0, 0, 600)]
    assert (shown.tips, shown.declared, shown.unassigned) == (900, 0, 300)


def test_a_pool_by_hours_shares_the_day_s_tips_declared_cash_and_pool_by_points_times_hours(team, make_user):
    run("tip.rule.create", {"name": "Everyone", "roles": [{"role": "Waiter"}, {"role": "Kitchen", "points": "0.5"}]})
    user = make_user("bea", role="hub_employee")
    run("staff.member.update", {"id": str(team["bea"].id), "user_id": str(user.person.pk)})
    run("tip.declaration.add", {"amount": 100}, as_user(user))
    shown = preview()
    assert shown.has_rules is True
    assert lines(shown) == [
        ("Ana Ruiz", "Waiter", 4 * HOUR, 600, 0, 600, 400, 400),
        ("Bea Ruiz", "Waiter", 4 * HOUR, 0, 100, 100, 400, 400),
        ("Carlos Ruiz", "Kitchen", 4 * HOUR, 0, 0, 0, 200, 200),
    ]
    assert (shown.tips, shown.declared, shown.unassigned) == (900, 100, 0)
    assert Declaration.objects.count() == 1  # nothing else is saved


def test_a_tip_out_of_sales_goes_to_the_kitchen_before_the_waiters_pool(team):
    run(
        "tip.rule.create",
        {
            "name": "Floor",
            "split_by": "equal",
            "roles": [{"role": "Waiter"}],
            "tip_outs": [{"from_role": "Waiter", "to_role": "Kitchen", "percent": "10"}],
        },
    )
    handed = (Sale.objects.get(pk=team["sale"].id).subtotal * 10 + 50) // 100
    pot = 600 - handed + 300
    assert lines(preview()) == [
        ("Ana Ruiz", "Waiter", 4 * HOUR, 600, 0, 600, pot // 2 + pot % 2, pot // 2 + pot % 2),
        ("Bea Ruiz", "Waiter", 4 * HOUR, 0, 0, 0, pot // 2, pot // 2),
        ("Carlos Ruiz", "Kitchen", 4 * HOUR, 0, 0, 0, handed, handed),
    ]


def test_only_the_day_s_active_tips_declared_cash_and_charged_sales_count(team):
    """A voided tip, the cash declared another day, a voided sale and a sale of another day leave the split as it was."""
    floor = {
        "name": "Floor",
        "split_by": "equal",
        "roles": [{"role": "Waiter"}],
        "tip_outs": [{"from_role": "Waiter", "to_role": "Kitchen", "percent": "10"}],
    }
    run("tip.rule.create", floor)
    before = preview()
    yesterday = business_today() - dt.timedelta(days=1)
    served = {"payments": CARD, "staff_id": str(team["ana"].id)}
    voided = add_tip(400, "card", sale_id=str(charge("1", **served).id))
    run("tip.tip.void", {"id": str(voided.id), "reason": "typed twice"})
    void(charge("10", **served))
    Sale.objects.filter(pk=charge("10", **served).id).update(business_day=yesterday)
    Declaration.objects.create(member_id=team["bea"].id, shift_id=uuid.uuid7(), day=yesterday, amount=5000)
    kept = Sale.objects.filter(business_day=business_today(), status=Sale.Status.COMPLETED, staff_id=team["ana"].id)
    handed = (sum(sale.subtotal for sale in kept) * 10 + 50) // 100
    after = preview()
    assert kept.count() == 2
    assert {row.member_name: row.receives for row in after.rows}["Carlos Ruiz"] == handed
    assert (after.tips, after.declared, after.unassigned) == (before.tips, before.declared, before.unassigned)
    assert [row.tips for row in after.rows] == [row.tips for row in before.rows]
    assert sum(row.total for row in after.rows) == after.tips + after.declared


def test_the_preview_saves_nothing_and_records_no_event(team):
    run("tip.rule.create", {"name": "Everyone", "roles": [{"role": "Waiter"}, {"role": "Kitchen", "points": "0.5"}]})
    kept = (Tip, Declaration, Rule, RuleRole, RuleTipOut, Movement, OutboxEvent)
    before = [model.objects.count() for model in kept]
    assert preview().unassigned == 0
    assert [model.objects.count() for model in kept] == before


def test_a_past_day_is_split_with_its_own_tips_and_working_days(team):
    run("tip.rule.create", {"name": "Waiters", "roles": [{"role": "Waiter"}]})
    yesterday = business_today() - dt.timedelta(days=1)
    Tip.objects.update(created_at=timezone.now() - dt.timedelta(days=1))
    clocked(team["bea"], 2, day=yesterday)
    shown = preview(day=yesterday.isoformat())
    assert lines(shown) == [
        ("Ana Ruiz", "Waiter", None, 600, 0, 600, 0, 0),
        ("Bea Ruiz", "Waiter", 2 * HOUR, 0, 0, 0, 900, 900),
    ]
    with pytest.raises(Conflict) as empty:
        preview()
    assert (empty.value.code, str(empty.value)) == ("tip.day_without_tips", "That day has no tips.")


def test_with_rules_the_split_needs_time_clock_and_without_them_it_does_not(team, monkeypatch):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"attendance"}))
    assert [row.worked_seconds for row in preview().rows] == [None]
    run("tip.rule.create", {"name": "Waiters", "roles": [{"role": "Waiter"}]})
    with pytest.raises(Conflict) as off:
        preview()
    assert (off.value.code, str(off.value)) == (
        "tip.attendance_off",
        "Time clock is not on: the distribution comes from the clocked working days.",
    )


def test_only_whoever_manages_tips_sees_the_preview(team):
    with pytest.raises(PermissionDenied):
        preview(ctx_for("hub_employee"))
    assert preview(ctx_for("hub_manager")).tips == 900


def test_a_business_never_splits_the_tips_of_another(team, hub_b):
    with use_hub(hub_b):
        in_b = ctx_for(scope=B)
        with pytest.raises(Conflict):
            preview(in_b)
        with_cash(in_b)
        run("cash_register.settings.update", {"enable_cash_register": False}, in_b)
        run("tip.tip.add", {"amount": 700, "pool": True}, in_b)
        assert (preview(in_b).tips, preview(in_b).rows) == (700, [])
    assert preview().tips == 900


def test_a_day_with_only_declared_cash_is_split_too(coffee, make_user):
    waiter = run("staff.role.create", {"name": "Waiter"})
    ana, bea = (member(name, role_id=str(waiter.id)) for name in ("Ana", "Bea"))
    for person in (ana, bea):
        clocked(person, 2)
    user = make_user("ana", role="hub_employee")
    run("staff.member.update", {"id": str(ana.id), "user_id": str(user.person.pk)})
    run("tip.declaration.add", {"amount": 500}, as_user(user))
    run("tip.rule.create", {"name": "Waiters", "split_by": "equal", "roles": [{"role": "Waiter"}]})
    shown = preview()
    assert (shown.tips, shown.declared) == (0, 500)
    assert [(row.member_name, row.declared, row.total) for row in shown.rows] == [("Ana Ruiz", 500, 250), ("Bea Ruiz", 0, 250)]


def test_a_working_day_waiting_for_review_counts_as_there_with_no_hours(team):
    run("tip.rule.create", {"name": "Waiters", "split_by": "equal", "roles": [{"role": "Waiter"}]})
    Record.objects.filter(member_id=team["bea"].id).update(clock_out_at=None, status=Record.Status.NEEDS_REVIEW)
    rows = {row.member_name: (row.worked_seconds, row.receives) for row in preview().rows}
    assert rows["Bea Ruiz"] == (0, 450)
    assert rows["Ana Ruiz"] == (4 * HOUR, 450)


def test_the_preview_says_when_a_working_day_of_that_day_is_open_or_waiting_for_review(team):
    """Approving waits until Time clock closes them; without rules Time clock is not read, so nothing is said."""
    assert preview().open_shifts is False
    open_one = run("attendance.record.clock_in", {"member_id": str(team["bea"].id)})
    assert preview().open_shifts is False
    run("tip.rule.create", {"name": "Everyone", "roles": [{"role": "Waiter"}]})
    assert preview().open_shifts is True
    Record.objects.filter(pk=open_one.id).update(status=Record.Status.NEEDS_REVIEW)
    assert preview().open_shifts is True
    Record.objects.filter(pk=open_one.id).update(status=Record.Status.CLOSED, clock_out_at=timezone.now())
    assert preview().open_shifts is False
