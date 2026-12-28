"""The report of the team's tips, by person and by clocked working day (TIP-F13), and an employee's own tips of today and
of the week (TIP-F14): active tips only, by payment method, with the voided ones told apart; a business
never reads another's."""

import dataclasses
import datetime as dt
import json

import pytest
from django.utils import timezone
from live.errors import Conflict, PermissionDenied
from live.operations import get

from apps.attendance.models import Record
from apps.tip.models import Pool, PoolShare, Tip
from base import activation
from base.assistant import tools
from base.business import business_zone
from base.models import Membership
from base.services.sessions import ensure_hub_user
from base.tenancy.context import use_hub

from .conftest import CARD, HUB_DB, B, add_tip, as_user, charge, ctx_for, member, open_session, run, with_cash

pytestmark = HUB_DB


@pytest.fixture
def today():
    """The business day the test runs on, on the business's clock."""
    return timezone.localdate(timezone=business_zone())


def figures(row) -> tuple[int, int, int, int, int]:
    return (row.card, row.cash, row.other, row.total, row.count)


def report(ctx=None, **params):
    return run("tip.report.get", params, ctx)


def move(tip, days: int) -> None:
    """``tip`` recorded ``days`` days earlier than it was."""
    Tip.objects.filter(pk=tip.id).update(created_at=timezone.now() - dt.timedelta(days=days))


@pytest.fixture
def team(coffee):
    """Bea with a card tip of 100 and a cash one of 200, Ana with a card one of 300, 500 in cash to the pool, a
    «Bizum» tip of 50 for Ana, and a card tip of 900 for Bea voided."""
    open_session()
    bea, ana = member("Bea"), member("Ana")
    bizum = run("sale.payment_method.create", {"name": "Bizum", "type": "other"})
    of_bea, of_ana = (str(charge(payments=CARD, staff_id=str(person.id)).id) for person in (bea, ana))
    tips = {
        "bea_card": add_tip(100, "card", sale_id=of_bea),
        "bea_cash": add_tip(200, "cash", sale_id=of_bea),
        "ana_card": add_tip(300, "card", sale_id=of_ana),
        "pool": run("tip.tip.add", {"amount": 500, "pool": True}),
        "ana_bizum": add_tip(50, sale_id=of_ana, method_id=str(bizum.id), method=None),
        "voided": add_tip(900, "card", sale_id=of_bea),
    }
    run("tip.tip.void", {"id": str(tips["voided"].id), "reason": "wrong sale"})
    return {"bea": bea, "ana": ana, "tips": tips}


def test_by_person_each_one_s_active_tips_by_payment_method_and_the_unassigned_last(team):
    shown = report()
    assert [(row.member_id, row.member_name) for row in shown.rows] == [
        (team["ana"].id, "Ana Ruiz"),
        (team["bea"].id, "Bea Ruiz"),
        (None, ""),
    ]
    assert [figures(row) for row in shown.rows] == [(300, 0, 50, 350, 2), (100, 200, 0, 300, 2), (0, 500, 0, 500, 1)]
    assert figures(shown.totals) == (400, 700, 50, 1150, 5)
    assert (shown.by, shown.shifts_available) == ("person", True)


def test_the_period_is_today_unless_said_and_counts_business_days(team, today):
    move(team["tips"]["ana_card"], 1)
    move(team["tips"]["pool"], 3)
    shown = report()
    assert (shown.date_from, shown.date_to) == (today, today)
    assert figures(shown.totals) == (100, 200, 50, 350, 3)
    yesterday = (today - dt.timedelta(days=1)).isoformat()
    assert figures(report(date_from=yesterday, date_to=yesterday).totals) == (300, 0, 0, 300, 1)
    assert figures(report(date_from=(today - dt.timedelta(days=6)).isoformat()).totals) == (400, 700, 50, 1150, 5)


# The voided tips of the period, told apart (hub#5124)


def void_tip(tip) -> None:
    run("tip.tip.void", {"id": str(tip.id), "reason": "typed twice"})


@pytest.mark.parametrize("by", ["person", "shift"])
def test_the_report_tells_the_voided_tips_of_the_period_apart_and_never_counts_them(team, by):
    shown = report(by=by)
    assert figures(shown.voided) == (900, 0, 0, 900, 1)
    assert figures(shown.totals) == (400, 700, 50, 1150, 5)


def test_a_voided_tip_to_the_pool_is_among_the_voided_ones(team):
    void_tip(team["tips"]["pool"])
    shown = report()
    assert figures(shown.voided) == (900, 500, 0, 1400, 2)
    assert figures(shown.totals) == (400, 200, 50, 650, 4)
    assert [row.member_name for row in shown.rows] == ["Ana Ruiz", "Bea Ruiz"]


def test_a_period_with_every_tip_voided_has_no_lines_and_still_tells_them(team):
    for name, tip in team["tips"].items():
        if name != "voided":
            void_tip(tip)
    shown = report()
    assert (shown.rows, figures(shown.totals)) == ([], (0, 0, 0, 0, 0))
    assert figures(shown.voided) == (1300, 700, 50, 2050, 6)


def test_a_period_without_voided_tips_says_none(coffee):
    open_session()
    add_tip(100, "card", sale_id=str(charge(payments=CARD).id))
    shown = report()
    assert figures(shown.voided) == (0, 0, 0, 0, 0)
    assert figures(shown.totals) == (100, 0, 0, 100, 1)


def test_the_voided_tips_of_another_period_are_not_mixed_in(team, today):
    """A tip counts on the business day it was recorded on, as the list filters it, whenever it was voided."""
    move(team["tips"]["voided"], 1)
    yesterday = (today - dt.timedelta(days=1)).isoformat()
    assert figures(report().voided) == (0, 0, 0, 0, 0)
    assert figures(report(date_from=yesterday, date_to=yesterday).voided) == (900, 0, 0, 900, 1)
    assert figures(report(date_from=yesterday).voided) == (900, 0, 0, 900, 1)
    before = (today - dt.timedelta(days=2)).isoformat()
    assert figures(report(date_from=before, date_to=before).voided) == (0, 0, 0, 0, 0)


def test_the_voided_tips_are_those_the_list_shows_for_the_same_days(team, today):
    void_tip(team["tips"]["pool"])
    listed = run("tip.tip.list", {"status": "voided", "date_from": today.isoformat(), "date_to": today.isoformat()})
    voided = report().voided
    assert (voided.count, voided.total) == (listed.total, sum(row.amount for row in listed.rows))


def test_the_assistant_hears_how_many_tips_were_voided_and_how_much_they_come_to(team):
    """What the model is given to answer with: silent about the voided ones, it said there were none."""
    heard = tools.run(ctx_for(), get("tip.report.get"), json.dumps({"by": "person"}))
    voided = json.loads(heard.content)["voided"]
    assert (voided["count"], voided["total"]) == (1, "€9.00")


def test_by_shift_each_clocked_working_day_with_the_tips_of_its_person_while_it_ran(team):
    shift = run("attendance.record.clock_in", {"member_id": str(team["bea"].id)})
    during = add_tip(70, "card", sale_id=str(charge(payments=CARD, staff_id=str(team["bea"].id)).id))
    of_another = add_tip(20, "cash", sale_id=str(charge(payments=CARD, staff_id=str(team["ana"].id)).id))
    run("attendance.record.clock_out", {"member_id": str(team["bea"].id)})
    after = add_tip(30, "card", sale_id=str(charge(payments=CARD, staff_id=str(team["bea"].id)).id))
    shown = report(by="shift")
    assert (shown.by, shown.shifts_available) == ("shift", True)
    first, outside = shown.rows
    assert (first.shift_id, first.member_id, first.member_name) == (shift.id, team["bea"].id, "Bea Ruiz")
    assert (first.clock_in_at, first.clock_out_at is not None) == (shift.clock_in_at, True)
    assert figures(first) == (during.amount, 0, 0, 70, 1)
    assert (outside.shift_id, outside.member_id) == (None, None)
    assert figures(outside) == (400 + after.amount, 700 + of_another.amount, 50, 1200, 7)
    assert figures(shown.totals) == (500, 720, 50, 1270, 8)


def test_by_shift_a_working_day_still_open_runs_until_now_and_one_without_tips_is_listed(team):
    run("attendance.record.clock_in", {"member_id": str(team["ana"].id)})
    add_tip(40, "cash", sale_id=str(charge(payments=CARD, staff_id=str(team["ana"].id)).id))
    run("attendance.record.clock_in", {"member_id": str(team["bea"].id)})
    rows = report(by="shift").rows
    assert [(row.member_name, row.clock_out_at, figures(row)) for row in rows[:2]] == [
        ("Ana Ruiz", None, (0, 40, 0, 40, 1)),
        ("Bea Ruiz", None, (0, 0, 0, 0, 0)),
    ]


def test_by_shift_a_working_day_clocked_in_the_evening_before_keeps_its_tips_after_midnight(team, today):
    """A bar that closes past midnight: tonight's tips are of the working day clocked in yesterday evening, and one
    that ended before today began is not listed."""
    midnight = dt.datetime.combine(today, dt.time.min, tzinfo=business_zone())
    over, still = (run("attendance.record.clock_in", {"member_id": str(team[name].id)}) for name in ("ana", "bea"))
    yesterday = {"work_date": today - dt.timedelta(days=1), "clock_in_at": midnight - dt.timedelta(hours=4)}
    Record.objects.filter(pk=over.id).update(
        **yesterday, clock_out_at=midnight - dt.timedelta(hours=1), status=Record.Status.CLOSED
    )
    Record.objects.filter(pk=still.id).update(**yesterday)
    rows = report(by="shift").rows
    assert [(row.member_name, row.shift_id, figures(row)) for row in rows[:-1]] == [
        ("Bea Ruiz", still.id, (100, 200, 0, 300, 2))
    ]


def test_by_shift_without_time_clock_says_so_and_still_gives_the_totals(team, monkeypatch):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"attendance"}))
    shown = report(by="shift")
    assert (shown.shifts_available, shown.rows) == (False, [])
    assert figures(shown.totals) == (400, 700, 50, 1150, 5)
    assert report().shifts_available is True


def test_only_whoever_manages_tips_reads_the_report(team):
    with pytest.raises(PermissionDenied):
        report(ctx_for("hub_employee"))
    assert figures(report(ctx_for("hub_manager")).totals) == (400, 700, 50, 1150, 5)


def test_a_business_never_reads_the_tips_of_another_in_its_report(team, hub_b):
    with use_hub(hub_b):
        in_b = ctx_for(scope=B)
        assert report(in_b).rows == []
        with_cash(in_b)
        run("cash_register.settings.update", {"enable_cash_register": False}, in_b)
        run("tip.tip.add", {"amount": 700, "pool": True}, in_b)
        assert figures(report(in_b).totals) == (0, 700, 0, 700, 1)
    assert figures(report().totals) == (400, 700, 50, 1150, 5)


# My tips


@pytest.fixture
def bea_signed_in(team, make_user):
    """Bea's own user, an employee, linked to her record of the team."""
    user = make_user("bea", role="hub_employee")
    run("staff.member.update", {"id": str(team["bea"].id), "user_id": str(user.person.pk)})
    return as_user(user)


def mine(ctx):
    return run("tip.report.mine", {}, ctx)


def test_my_tips_of_today_and_of_the_week_by_payment_method_and_only_mine(bea_signed_in, team, today):
    shown = mine(bea_signed_in)
    week_from = today - dt.timedelta(days=today.weekday())
    assert (shown.member_name, shown.today, shown.week_from) == ("Bea Ruiz", today, week_from)
    assert figures(shown.day) == (100, 200, 0, 300, 2)
    assert figures(shown.week) == (100, 200, 0, 300, 2)


def test_my_tips_tell_my_voided_ones_apart_and_never_those_of_another(bea_signed_in, team):
    void_tip(team["tips"]["ana_card"])
    void_tip(team["tips"]["pool"])
    shown = mine(bea_signed_in)
    assert figures(shown.day_voided) == figures(shown.week_voided) == (900, 0, 0, 900, 1)
    assert figures(shown.day) == figures(shown.week) == (100, 200, 0, 300, 2)


def test_my_voided_tips_count_on_the_day_they_were_recorded(bea_signed_in, team, today):
    void_tip(team["tips"]["bea_cash"])
    move(team["tips"]["bea_cash"], today.weekday())
    move(team["tips"]["voided"], today.weekday() + 1)
    shown = mine(bea_signed_in)
    on_monday_too = today.weekday() == 0
    assert figures(shown.day_voided) == ((0, 200, 0, 200, 1) if on_monday_too else (0, 0, 0, 0, 0))
    assert figures(shown.week_voided) == (0, 200, 0, 200, 1)


def test_the_assistant_hears_the_voided_ones_among_my_tips(bea_signed_in):
    heard = json.loads(tools.run(bea_signed_in, get("tip.report.mine"), "{}").content)
    assert [(heard[key]["count"], heard[key]["total"]) for key in ("day_voided", "week_voided")] == [(1, "€9.00")] * 2


def test_my_tips_of_the_week_start_on_monday(bea_signed_in, team, today):
    move(team["tips"]["bea_cash"], today.weekday())
    move(team["tips"]["bea_card"], today.weekday() + 1)
    shown = mine(bea_signed_in)
    on_monday_too = today.weekday() == 0
    assert figures(shown.day) == ((0, 200, 0, 200, 1) if on_monday_too else (0, 0, 0, 0, 0))
    assert figures(shown.week) == (0, 200, 0, 200, 1)


def test_my_tips_say_what_was_paid_to_me_and_what_is_still_owed_to_me(bea_signed_in, team):
    shown = mine(bea_signed_in)
    assert (shown.paid, shown.pending) == (0, 300)  # no split rules: her own active tips are hers
    run("tip.payout.add", {"member_id": str(team["bea"].id), "amount": 100, "way": "other"})
    shown = mine(bea_signed_in)
    assert (shown.paid, shown.pending) == (100, 200)


def test_what_is_still_owed_to_me_is_negative_when_i_declared_more_than_was_left_to_me(bea_signed_in, team, today):
    approved = Pool.objects.create(day=today, tips=300, declared=500, unassigned=0)
    PoolShare.objects.create(
        pool=approved, member_id=team["bea"].id, tips=300, declared=500, gives=0, receives=0, total=100
    )
    shown = mine(bea_signed_in)
    assert (shown.paid, shown.pending) == (0, -400)


def test_without_a_record_of_the_team_there_are_no_tips_of_mine(team, make_user):
    with pytest.raises(Conflict) as refused:
        mine(as_user(make_user("eva", role="hub_employee")))
    assert refused.value.code == "tip.member_not_linked"
    assert str(refused.value) == "Your user is not linked to any staff record: ask a manager to link it in Staff."


def test_an_employee_reads_their_own_tips_but_not_the_report(bea_signed_in):
    assert mine(bea_signed_in).day.total == 300
    with pytest.raises(PermissionDenied):
        report(bea_signed_in)


def test_my_tips_in_one_business_are_never_those_of_another(bea_signed_in, team, hub_b):
    user = bea_signed_in.actor
    Membership.objects.create(user=user, host=B.key, role="hub_employee")
    with use_hub(hub_b):
        in_b = dataclasses.replace(ctx_for("hub_employee", scope=B), actor=user)
        person = ensure_hub_user(user)
        bea_in_b = run(
            "staff.member.create", {"first_name": "Bea", "last_name": "B", "user_id": str(person.pk)}, ctx_for(scope=B)
        )
        assert figures(mine(in_b).day) == (0, 0, 0, 0, 0)
        assert (mine(in_b).paid, mine(in_b).pending) == (0, 0)
        assert mine(in_b).member_name == "Bea B"
        assert bea_in_b.id != team["bea"].id
    assert figures(mine(bea_signed_in).day) == (100, 200, 0, 300, 2)
