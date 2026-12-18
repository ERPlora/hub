"""A working day that runs past midnight is wholly of the day it began on, as Time clock keeps it: a tip recorded
during it goes into that day's split, with its person's working day or, for a tip of nobody clocked in, with the team's
of the evening before while one of them still runs. Recorded outside every working day, it is of the day it is
recorded on. A sale goes into a tip-out of sales by the same rule, on the moment it was charged; the sale itself keeps
its own business day."""

import datetime as dt
from types import SimpleNamespace

import pytest
from live.errors import Conflict

from apps.tip.queries import shift_day
from base import activation

from .conftest import CARD, HUB_DB, add_tip, charge, member, open_session, run

#: The instants of a night in December, in UTC; Madrid is an hour ahead.
EVENING = "2026-12-02T21:00"  # 22:00 in Madrid: the bar opens
BEFORE_MIDNIGHT = "2026-12-02T22:00"  # 23:00
PAST_MIDNIGHT = "2026-12-02T23:30"  # 00:30 of the next day
CLOSING = "2026-12-03T01:00"  # 02:00: the bar closes
EARLY_MORNING = "2026-12-03T05:00"  # 06:00
NEXT_NOON = "2026-12-03T11:00"  # 12:00, fourteen hours after the evening's clock-in
FIRST_DAY, NEXT_DAY = dt.date(2026, 12, 2), dt.date(2026, 12, 3)

pytestmark = [HUB_DB, pytest.mark.parametrize("clock", [EVENING], ids=["evening"], indirect=True)]


@pytest.fixture
def waiters(coffee):
    """Ana and Bea, waiters, with the open drawer and the rule «Everyone»: the waiters share by clocked hours."""
    open_session()
    waiter = run("staff.role.create", {"name": "Waiter"})
    ana, bea = (member(name, role_id=str(waiter.id)) for name in ("Ana", "Bea"))
    run("tip.rule.create", {"name": "Everyone", "roles": [{"role": "Waiter"}]})
    return ana, bea


def clock_in(*people) -> None:
    for person in people:
        run("attendance.record.clock_in", {"member_id": str(person.id)})


def clock_out(*people) -> None:
    for person in people:
        run("attendance.record.clock_out", {"member_id": str(person.id)})


def served_by(person, amount: int):
    """A card tip of ``amount`` cents on a sale ``person`` served, charged now."""
    return add_tip(amount, "card", sale_id=str(charge(payments=CARD, staff_id=str(person.id)).id))


def preview(day: dt.date):
    return run("tip.policy.preview", {"day": day.isoformat()})


def lines(shown) -> list[tuple]:
    return [(row.member_name, row.tips, row.gives, row.receives, row.total) for row in shown.rows]


def without_tips(day: dt.date) -> str:
    with pytest.raises(Conflict) as refused:
        preview(day)
    return refused.value.code


def test_the_tips_past_midnight_of_a_night_shift_are_shared_by_its_team_on_the_day_it_began(waiters, clock_to):
    ana, bea = waiters
    clock_in(ana, bea)
    clock_to(BEFORE_MIDNIGHT)
    served_by(ana, 100)
    clock_to(PAST_MIDNIGHT)
    served_by(ana, 200)
    clock_to(CLOSING)
    clock_out(ana, bea)
    shown = preview(FIRST_DAY)
    assert (shown.tips, shown.unassigned, shown.open_shifts) == (300, 0, False)
    assert lines(shown) == [("Ana Ruiz", 300, 300, 150, 150), ("Bea Ruiz", 0, 0, 150, 150)]
    assert without_tips(NEXT_DAY) == "tip.day_without_tips"


def test_a_tip_to_the_pool_past_midnight_goes_with_the_evening_s_working_days_still_running(waiters, clock_to):
    ana, bea = waiters
    clock_in(ana, bea)
    clock_to(PAST_MIDNIGHT)
    run("tip.tip.add", {"amount": 300, "pool": True})
    clock_to(CLOSING)
    clock_out(ana, bea)
    assert lines(preview(FIRST_DAY)) == [("Ana Ruiz", 0, 0, 150, 150), ("Bea Ruiz", 0, 0, 150, 150)]


def test_the_tip_of_someone_who_already_left_goes_with_the_team_still_on_the_night(waiters, clock_to):
    ana, bea = waiters
    clock_in(ana, bea)
    clock_to(BEFORE_MIDNIGHT)
    clock_out(ana)
    clock_to(PAST_MIDNIGHT)
    served_by(ana, 200)
    clock_to(CLOSING)
    clock_out(bea)
    assert preview(FIRST_DAY).tips == 200
    assert without_tips(NEXT_DAY) == "tip.day_without_tips"


def test_whoever_clocked_in_after_midnight_keeps_their_tips_on_their_own_working_day(waiters, clock_to):
    """Ana's night is still running at six in the morning; Bea's working day began that morning: hers is the next day's."""
    ana, bea = waiters
    clock_in(ana)
    clock_to(EARLY_MORNING)
    clock_in(bea)
    served_by(bea, 100)
    clock_to("2026-12-03T06:00")
    clock_out(ana, bea)
    assert lines(preview(NEXT_DAY)) == [("Bea Ruiz", 100, 100, 100, 100)]
    assert without_tips(FIRST_DAY) == "tip.day_without_tips"


def test_a_tip_after_the_night_s_team_clocked_out_is_of_the_day_it_is_recorded_on(waiters, clock_to):
    """Ana is not clocked in when her tip is recorded; Bea's working day running then began that morning."""
    ana, bea = waiters
    clock_in(ana, bea)
    clock_to(CLOSING)
    clock_out(ana, bea)
    clock_to(EARLY_MORNING)
    clock_in(bea)
    served_by(ana, 100)
    assert preview(NEXT_DAY).tips == 100
    assert without_tips(FIRST_DAY) == "tip.day_without_tips"


def test_a_forgotten_clock_out_does_not_take_the_next_day_s_tips(waiters, clock_to):
    """Ana never clocked out: fourteen hours on, her working day waits for review and no longer runs."""
    ana, bea = waiters
    clock_in(ana)
    clock_to(NEXT_NOON)
    served_by(bea, 100)
    assert preview(NEXT_DAY).tips == 100
    assert without_tips(FIRST_DAY) == "tip.day_without_tips"


def test_without_time_clock_a_tip_past_midnight_is_of_the_day_it_is_recorded_on(waiters, clock_to, monkeypatch):
    ana, _bea = waiters
    run("tip.rule.delete", {"rule": "Everyone"})
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"attendance"}))
    clock_to(PAST_MIDNIGHT)
    served_by(ana, 200)
    assert lines(preview(NEXT_DAY)) == [("Ana Ruiz", 200, 0, 0, 200)]


def test_an_approved_night_refuses_to_change_its_tips_past_midnight(waiters, clock_to):
    ana, bea = waiters
    clock_in(ana, bea)
    clock_to(PAST_MIDNIGHT)
    tip = served_by(ana, 200)
    clock_to(CLOSING)
    clock_out(ana, bea)
    assert run("tip.pool.settle", {"day": FIRST_DAY.isoformat()}).tips == 200
    for name, data in (("tip.tip.update", {"amount": 700}), ("tip.tip.void", {})):
        with pytest.raises(Conflict) as refused:
            run(name, {"id": str(tip.id), "reason": "typo", **data})
        assert refused.value.code == "tip.day_settled"


def test_a_tip_of_the_night_is_recorded_though_the_next_day_is_already_approved(waiters, clock_to):
    """Bea worked a short shift just after midnight and her day was approved; Ana's night, still running, is not."""
    ana, bea = waiters
    clock_in(ana)
    clock_to("2026-12-02T23:05")
    clock_in(bea)
    served_by(bea, 100)
    clock_to("2026-12-02T23:20")
    clock_out(bea)
    run("tip.pool.settle", {"day": NEXT_DAY.isoformat()})
    clock_to(PAST_MIDNIGHT)
    served_by(ana, 200)
    clock_to(CLOSING)
    clock_out(ana)
    assert lines(preview(FIRST_DAY)) == [("Ana Ruiz", 200, 200, 200, 200)]


def test_a_night_tip_approved_with_its_day_is_not_owed_again_as_its_own(waiters, clock_to):
    """Once the rules are gone, each one's tips of the days not approved are theirs: never one already shared."""
    ana, bea = waiters
    clock_in(ana, bea)
    clock_to(PAST_MIDNIGHT)
    served_by(ana, 200)
    clock_to(CLOSING)
    clock_out(ana, bea)
    run("tip.pool.settle", {"day": FIRST_DAY.isoformat()})
    run("tip.rule.delete", {"rule": "Everyone"})
    due = run("tip.payout.due", {})
    assert [(row.member_name, row.pending) for row in due.rows] == [("Ana Ruiz", 100), ("Bea Ruiz", 100)]


@pytest.fixture
def kitchen(waiters):
    """Carlos, the kitchen, to whom each waiter hands 10 % of their sales before taxes in the rule «Everyone»."""
    carlos = member("Carlos", role_id=str(run("staff.role.create", {"name": "Kitchen"}).id))
    tip_out = {"from_role": "Waiter", "to_role": "Kitchen", "percent": "10", "base": "sales"}
    run("tip.rule.update", {"rule": "Everyone", "tip_outs": [tip_out]})
    return carlos


def received(day: dt.date, name: str = "Carlos Ruiz") -> int:
    return next(row.receives for row in preview(day).rows if row.member_name == name)


#: A tenth of a coffee's taxable base (1.50 € with 21 % VAT, 1.24 € before taxes), and of ten of them on one sale.
ONE_COFFEE, TEN_COFFEES = 12, 124


def night_of_coffees(waiters, kitchen, clock_to):
    """From ten to two, Ana, Bea and Carlos on: Ana serves a coffee with a 10 € tip at eleven and ten more coffees at
    half past midnight."""
    ana, bea = waiters
    clock_in(ana, bea, kitchen)
    clock_to(BEFORE_MIDNIGHT)
    served_by(ana, 1000)
    clock_to(PAST_MIDNIGHT)
    charge("10", payments=CARD, staff_id=str(ana.id))
    clock_to(CLOSING)
    clock_out(ana, bea, kitchen)
    return waiters


def test_the_sales_past_midnight_of_a_night_shift_count_in_its_tip_out(waiters, kitchen, clock_to):
    night_of_coffees(waiters, kitchen, clock_to)
    assert received(FIRST_DAY) == ONE_COFFEE + TEN_COFFEES


def test_a_sale_past_midnight_of_someone_who_already_left_counts_with_the_team_still_on_the_night(
    waiters, kitchen, clock_to
):
    """Ana clocked out at eleven; the table she served pays at half past midnight, while Bea and Carlos are still in.
    Her working day of the next noon began after that sale: it is not the one the sale was charged in."""
    ana, bea = waiters
    clock_in(ana, bea, kitchen)
    clock_to(BEFORE_MIDNIGHT)
    served_by(ana, 1000)
    clock_out(ana)
    clock_to(PAST_MIDNIGHT)
    charge("10", payments=CARD, staff_id=str(ana.id))
    clock_to(CLOSING)
    clock_out(bea, kitchen)
    clock_to(NEXT_NOON)
    clock_in(ana)
    assert received(FIRST_DAY) == ONE_COFFEE + TEN_COFFEES


def test_the_night_s_sales_past_midnight_do_not_count_again_in_the_next_day(waiters, kitchen, clock_to):
    ana, _bea = night_of_coffees(waiters, kitchen, clock_to)
    clock_to(NEXT_NOON)
    clock_in(ana, kitchen)
    served_by(ana, 500)
    clock_to("2026-12-03T12:00")
    clock_out(ana, kitchen)
    assert received(NEXT_DAY) == ONE_COFFEE


def test_whoever_clocked_in_after_midnight_keeps_their_sales_on_their_own_working_day(waiters, kitchen, clock_to):
    """Ana's and Carlos's night is still running at six in the morning; Bea left at eleven and is back at six for her
    next working day."""
    ana, bea = waiters
    clock_in(ana, bea, kitchen)
    clock_to(BEFORE_MIDNIGHT)
    served_by(bea, 1000)
    clock_out(bea)
    clock_to(EARLY_MORNING)
    clock_in(bea)
    served_by(bea, 100)
    clock_to("2026-12-03T06:00")
    clock_out(ana, bea, kitchen)
    assert received(FIRST_DAY) == ONE_COFFEE


def test_a_forgotten_clock_out_does_not_take_the_next_day_s_sales(waiters, kitchen, clock_to):
    """Ana never clocked out: fourteen hours on, her working day waits for review and no longer runs. Bea serves without
    clocking in."""
    ana, bea = waiters
    clock_in(ana)
    clock_to(NEXT_NOON)
    clock_in(kitchen)
    clock_to("2026-12-03T11:30")
    served_by(bea, 100)
    assert received(NEXT_DAY) == ONE_COFFEE


def test_every_page_of_working_days_is_read(monkeypatch):
    """Time clock answers a page of working days at a time: a busy week has more than one."""
    working = [SimpleNamespace(number=number) for number in range(shift_day.SHIFTS_PAGE + 1)]

    def answer(ctx, name, asked):
        return SimpleNamespace(rows=working[asked["offset"] :][: asked["limit"]], total=len(working))

    monkeypatch.setattr(shift_day, "answer_if_on", answer)
    assert shift_day.working_days(None, FIRST_DAY, NEXT_DAY) == working
