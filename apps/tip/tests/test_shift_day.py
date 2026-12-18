"""A working day that runs past midnight is wholly of the day it began on, as Time clock keeps it: a tip recorded
during it goes into that day's split, with its person's working day or, for a tip of nobody clocked in, with the team's
of the evening before while one of them still runs. Recorded outside every working day, it is of the day it is
recorded on."""

import datetime as dt

import pytest
from live.errors import Conflict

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
