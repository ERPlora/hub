"""The usual week (SCHEDULE-F02, F03, F14): saving a day replaces its intervals and confirms the week, several days are
saved at once in one write, and the default week is confirmed as it is, without changing an hour."""

import pytest
from live.errors import Conflict

from apps.schedule.models import WeekDay
from apps.schedule.schemas.fields import NoParamsIn
from apps.schedule.schemas.week import SetDayIn, SetDaysIn

from .conftest import HUB_DB, A
from .test_services import confirmed, hours, names, outbox, run, t

pytestmark = HUB_DB


def stored(day: int):
    row = WeekDay.objects.get(weekday=day)
    return row.is_closed, [
        (i.position, i.open_time, i.close_time)
        for i in row.intervals.order_by("position")
    ]


def test_saving_a_day_replaces_its_intervals_sorted_and_confirms_the_week():
    week = run(
        "schedule.week.set_day",
        SetDayIn(weekday=0, intervals=hours(("17:00", "20:00"), ("10:00", "14:00"))),
    )
    assert stored(0) == (
        False,
        [(0, t("10:00"), t("14:00")), (1, t("17:00"), t("20:00"))],
    )
    assert confirmed()
    assert [i.open_time for i in week.days[0].intervals] == [t("10:00"), t("17:00")]
    assert outbox() == [("schedule.week.updated", A.key, {"weekday": 0})]
    # Saving again replaces, never adds.
    run(
        "schedule.week.set_day",
        SetDayIn(weekday=0, intervals=hours(("09:00", "13:00"))),
    )
    assert stored(0) == (False, [(0, t("09:00"), t("13:00"))])


def test_a_closed_day_keeps_no_interval_and_an_unset_day_is_created():
    WeekDay.objects.filter(weekday=6).delete()
    run(
        "schedule.week.set_day",
        SetDayIn(weekday=6, is_closed=True, intervals=hours(("10:00", "14:00"))),
    )
    assert stored(6) == (True, [])
    run(
        "schedule.week.set_day",
        SetDayIn(weekday="sábado", intervals=hours(("00:00", "00:00"))),
    )
    assert stored(5) == (False, [(0, t("00:00"), t("00:00"))])
    run(
        "schedule.week.set_day",
        SetDayIn(weekday=4, intervals=hours(("22:00", "02:00"))),
    )
    assert stored(4) == (False, [(0, t("22:00"), t("02:00"))])



def test_several_days_are_saved_at_once_and_the_days_not_sent_keep_their_hours():
    """«We open Tuesday to Sunday from 12:00 to 23:30 and close on Mondays»: one write, not one per day."""
    saturday_before = stored(5)
    days = [{"weekday": "lunes", "is_closed": True}, *({"weekday": day, "intervals": hours(("12:00", "23:30"))} for day in (1, 2, 3, 4, 6))]
    week = run("schedule.week.set_days", SetDaysIn(days=days))
    assert stored(0) == (True, [])
    assert [stored(day) for day in (1, 2, 3, 4, 6)] == [(False, [(0, t("12:00"), t("23:30"))])] * 5
    assert stored(5) == saturday_before
    assert confirmed() and week.confirmed
    assert [(day.weekday, day.is_closed) for day in week.days][:2] == [(0, True), (1, False)]
    # One notice per day saved, as saving each of them would give.
    assert outbox() == [("schedule.week.updated", A.key, {"weekday": day}) for day in (0, 1, 2, 3, 4, 6)]


def test_a_day_saved_at_once_replaces_its_intervals_sorted_and_an_unset_day_is_created():
    WeekDay.objects.filter(weekday=6).delete()
    run(
        "schedule.week.set_days",
        SetDaysIn(days=[{"weekday": 6, "intervals": hours(("17:00", "20:00"), ("10:00", "14:00"))}]),
    )
    assert stored(6) == (False, [(0, t("10:00"), t("14:00")), (1, t("17:00"), t("20:00"))])

def test_confirming_the_default_week_changes_no_hour():
    before = [stored(day) for day in range(7)]
    week = run("schedule.week.confirm", NoParamsIn())
    assert week.confirmed and confirmed()
    assert [stored(day) for day in range(7)] == before
    assert names() == ["schedule.week.updated"]
    # Confirming twice changes nothing and says nothing.
    run("schedule.week.confirm", NoParamsIn())
    assert names() == ["schedule.week.updated"]


def test_a_week_that_is_not_there_cannot_be_confirmed():
    WeekDay.objects.all().delete()
    with pytest.raises(Conflict) as refused:
        run("schedule.week.confirm", NoParamsIn())
    assert refused.value.code == "schedule.no_week"
    assert refused.value.message == "There are no weekly opening hours to confirm."
    assert not confirmed() and outbox() == []
