"""A block that repeats (APPOINTMENT-F16): its dates, and how one of them or all that follow it change or go."""

import datetime as dt
from functools import partial
from zoneinfo import ZoneInfo

import pytest
from live.errors import InvalidPayload, NotFound, PermissionDenied

from apps.appointment.models.blocked_times import BlockedTime, BlockedTimeSeries
from apps.appointment.schemas.blocked_times import BlockedTimeUpdateIn

from .conftest import HUB_DB, MONDAY, TUESDAY, at, make_block, run, wall
from .schema_checks import errors
from .write_checks import book, events, refused

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]

DAY = dt.timedelta(days=1)
WEDNESDAY, THURSDAY, FRIDAY = (TUESDAY + index * DAY for index in (1, 2, 3))
CANARY = ZoneInfo("Atlantic/Canary")


def lunch(salon, **extra):
    return run(
        "appointment.blocked_time.create",
        {
            "title": "Lunch",
            "block_type": "lunch",
            "start": wall(MONDAY, "13:00"),
            "end": wall(MONDAY, "14:00"),
            "staff": "Ana",
            "repeat": {"frequency": "daily", "until": TUESDAY},
            **extra,
        },
    )


def rows_of(series_id) -> list[BlockedTime]:
    return list(BlockedTime.objects.filter(series_id=series_id).order_by("start", "id"))


def whole(**extra):
    return run(
        "appointment.blocked_time.create",
        {"title": "Closed", "start": wall(MONDAY, "00:00"), "end": wall(MONDAY, "00:00"), "all_day": True, **extra},
    )


@pytest.fixture
def canary(monkeypatch):
    """A business on the Canary Islands' clock, an hour behind the deployment's."""
    monkeypatch.setattr("base.business.zone_of", lambda name: CANARY)


def canary_at(day: dt.date, hhmm: str) -> dt.datetime:
    return dt.datetime.combine(day, dt.time.fromisoformat(hhmm), tzinfo=CANARY)


def test_a_block_that_repeats_creates_one_block_per_date_and_nobody_books_them(salon):
    first = lunch(salon)
    rows = rows_of(first.series_id)
    assert [row.start for row in rows] == [at(MONDAY, "13:00"), at(TUESDAY, "13:00")]
    assert [(row.title, row.block_type, row.staff_id) for row in rows] == [("Lunch", "lunch", salon.ana.id)] * 2
    assert first.id == rows[0].id
    assert first.repeat.model_dump() == {"frequency": "daily", "until": TUESDAY}
    for day in (MONDAY, TUESDAY):
        refused("appointment.blocked", partial(book, salon, "13:30", day))
    assert len(events("appointment.blocked_time.created")) == 1
    assert events("appointment.blocked_time.created")[0]["series_id"] == str(first.series_id)
    page = run("appointment.blocked_time.list", {"date_from": MONDAY, "date_to": TUESDAY})
    assert [row.id for row in page.rows] == [row.id for row in rows]


def test_a_whole_day_block_repeats_whole_days():
    closed = run(
        "appointment.blocked_time.create",
        {
            "title": "Bridge",
            "start": wall(MONDAY, "00:00"),
            "end": wall(MONDAY, "00:00"),
            "all_day": True,
            "repeat": {"frequency": "weekly", "until": MONDAY + 11 * DAY},
        },
    )
    rows = rows_of(closed.series_id)
    assert [(row.start, row.end) for row in rows] == [
        (at(MONDAY + week * 7 * DAY, "00:00"), at(TUESDAY + week * 7 * DAY, "00:00"))
        for week in range(2)
    ]
    assert all(row.all_day for row in rows)


def test_a_weekly_block_repeats_on_the_day_of_the_week_of_its_first_date(salon):
    block = lunch(salon, repeat={"frequency": "weekly", "until": MONDAY + 8 * DAY})
    assert [row.start for row in rows_of(block.series_id)] == [at(MONDAY, "13:00"), at(MONDAY + 7 * DAY, "13:00")]


def test_a_block_that_repeats_must_end_on_or_after_its_first_day(salon):
    with pytest.raises(InvalidPayload) as caught:
        lunch(salon, repeat={"frequency": "daily", "until": MONDAY - DAY})
    assert set(caught.value.fields) == {"repeat.until"}
    assert not BlockedTime.objects.exists()
    assert lunch(salon, repeat={"frequency": "daily", "until": MONDAY}).series_id


def test_one_date_of_a_block_that_repeats_changes_and_the_others_stay(salon):
    first = lunch(salon)
    moved = run(
        "appointment.blocked_time.update",
        {"id": str(rows_of(first.series_id)[1].id), "title": "Dentist", "start": wall(TUESDAY, "15:00"), "end": wall(TUESDAY, "16:00")},
    )
    rows = rows_of(first.series_id)
    assert [(row.title, row.start) for row in rows] == [("Lunch", at(MONDAY, "13:00")), ("Dentist", at(TUESDAY, "15:00"))]
    assert (moved.title, moved.series_id) == ("Dentist", first.series_id)
    assert len(events("appointment.blocked_time.updated")) == 1


def test_a_block_that_does_not_repeat_changes(salon):
    block = make_block(at(MONDAY, "10:00"), at(MONDAY, "11:00"), title="Training")
    changed = run(
        "appointment.blocked_time.update",
        {"id": str(block.id), "title": "Meeting", "block_type": "meeting", "end": wall(MONDAY, "12:00"), "staff_id": str(salon.bea.id)},
    )
    assert (changed.title, changed.block_type, changed.end, changed.staff_id) == (
        "Meeting",
        "meeting",
        at(MONDAY, "12:00"),
        salon.bea.id,
    )
    assert changed.series_id is None


def test_a_change_from_one_date_on_moves_that_one_and_all_that_follow(salon):
    first = lunch(salon, repeat={"frequency": "daily", "until": THURSDAY})
    run("appointment.blocked_time.update", {"id": str(rows_of(first.series_id)[1].id), "title": "Gym", "start": wall(TUESDAY, "16:00"), "end": wall(TUESDAY, "17:00"), "scope": "following"})
    monday, *tail = BlockedTime.objects.order_by("start", "id")
    assert (monday.title, monday.start) == ("Lunch", at(MONDAY, "13:00"))
    assert [(row.title, row.start, row.series_id == tail[0].series_id) for row in tail] == [
        ("Gym", at(TUESDAY + index * DAY, "16:00"), True) for index in range(3)
    ]
    assert monday.series_id != tail[0].series_id
    old, new = BlockedTimeSeries.objects.order_by("start_date")
    assert (old.end_date, new.start_date, new.end_date, new.split_from_id) == (MONDAY, TUESDAY, THURSDAY, old.id)


def test_a_change_on_the_first_date_changes_the_whole_block(salon):
    first = lunch(salon)
    changed = run("appointment.blocked_time.update", {"id": str(first.id), "end": wall(MONDAY, "14:30"), "repeat": {"frequency": "daily", "until": FRIDAY}, "scope": "following"})
    assert [(row.end, row.series_id) for row in BlockedTime.objects.order_by("start")] == [
        (at(day, "14:30"), first.series_id) for day in (MONDAY, TUESDAY, FRIDAY - 2 * DAY, FRIDAY - DAY, FRIDAY)
    ]
    assert changed.repeat.model_dump() == {"frequency": "daily", "until": FRIDAY}
    assert BlockedTimeSeries.objects.count() == 1


def test_a_change_from_one_date_on_cannot_start_before_that_date(salon):
    first = lunch(salon)
    with pytest.raises(InvalidPayload) as caught:
        run(
            "appointment.blocked_time.update",
            {"id": str(rows_of(first.series_id)[1].id), "start": wall(MONDAY, "15:00"), "end": wall(MONDAY, "16:00"), "scope": "following"},
        )
    assert set(caught.value.fields) == {"start"}
    assert [row.start for row in rows_of(first.series_id)] == [at(MONDAY, "13:00"), at(TUESDAY, "13:00")]


def test_one_date_cannot_be_given_a_repetition():
    once = {"id": "00000000-0000-0000-0000-000000000001", "title": "Lunch", "repeat": {"frequency": "daily", "until": TUESDAY}}
    assert "__all__" in errors(BlockedTimeUpdateIn, **once)
    assert not errors(BlockedTimeUpdateIn, scope="following", **once)


def test_removing_one_date_leaves_the_others(salon):
    first = lunch(salon)
    run("appointment.blocked_time.delete", {"id": str(rows_of(first.series_id)[0].id)})
    assert [row.start for row in rows_of(first.series_id)] == [at(TUESDAY, "13:00")]


def test_removing_one_date_and_all_that_follow_ends_the_block_there(salon):
    first = lunch(salon, repeat={"frequency": "daily", "until": THURSDAY})
    run("appointment.blocked_time.delete", {"id": str(rows_of(first.series_id)[1].id), "scope": "following"})
    assert [row.start for row in BlockedTime.objects.order_by("start")] == [at(MONDAY, "13:00")]
    series = BlockedTimeSeries.objects.get()
    assert (series.end_date, series.split_from_id) == (MONDAY, None)


def test_removing_the_first_date_and_all_that_follow_removes_the_block(salon):
    first = lunch(salon)
    run("appointment.blocked_time.delete", {"id": str(first.id), "scope": "following"})
    assert not BlockedTime.objects.exists()
    assert not BlockedTimeSeries.objects.exists()


def test_a_block_that_is_not_there_is_not_changed(salon):
    gone = make_block(at(MONDAY, "10:00"), at(MONDAY, "11:00"))
    run("appointment.blocked_time.delete", {"id": str(gone.id)})
    with pytest.raises(NotFound) as caught:
        run("appointment.blocked_time.update", {"id": str(gone.id), "title": "Late"})
    assert caught.value.code == "appointment.blocked_time_not_found"


def test_an_employee_does_not_change_a_block(salon):
    block = make_block(at(MONDAY, "10:00"), at(MONDAY, "11:00"))
    with pytest.raises(PermissionDenied):
        run("appointment.blocked_time.update", {"id": str(block.id), "title": "Mine"}, role="hub_employee")


def test_the_agenda_painted_block_opens_with_what_repeats_it(salon):
    first = lunch(salon)
    said = run("appointment.blocked_time.get", {"id": str(first.id)})
    assert said.series_id == first.series_id


def test_renaming_a_whole_day_block_keeps_its_days(salon):
    block = whole()
    before = BlockedTime.objects.get(pk=block.id)
    run("appointment.blocked_time.update", {"id": str(block.id), "title": "Shut"})
    after = BlockedTime.objects.get(pk=block.id)
    assert (after.start, after.end) == (before.start, before.end)


def test_a_whole_day_block_changes_from_one_date_on_as_the_dialog_sends_it(salon):
    block = whole(repeat={"frequency": "daily", "until": WEDNESDAY})
    second = rows_of(block.series_id)[1]
    run(
        "appointment.blocked_time.update",
        {
            "id": str(second.id),
            "title": "Shut",
            "start": wall(TUESDAY, "00:00"),
            "end": wall(TUESDAY, "00:00"),
            "all_day": True,
            "scope": "following",
            "repeat": {"frequency": "daily", "until": WEDNESDAY},
        },
    )
    rows = list(BlockedTime.objects.filter(title="Shut").order_by("start"))
    assert [(row.start, row.end) for row in rows] == [
        (at(TUESDAY, "00:00"), at(WEDNESDAY, "00:00")),
        (at(WEDNESDAY, "00:00"), at(THURSDAY, "00:00")),
    ]


def test_a_whole_day_block_falls_on_its_day_in_another_zone(salon, canary):
    row = BlockedTime.objects.get(pk=whole().id)
    assert (row.start, row.end) == (canary_at(MONDAY, "00:00"), canary_at(TUESDAY, "00:00"))


def test_a_change_keeps_the_hour_typed_in_another_zone(salon, canary):
    block = run(
        "appointment.blocked_time.create",
        {"title": "Lunch", "start": wall(MONDAY, "13:00"), "end": wall(MONDAY, "14:00")},
    )
    run(
        "appointment.blocked_time.update",
        {"id": str(block.id), "start": wall(MONDAY, "15:00"), "end": wall(MONDAY, "16:00")},
    )
    row = BlockedTime.objects.get(pk=block.id)
    assert (row.start, row.end) == (canary_at(MONDAY, "15:00"), canary_at(MONDAY, "16:00"))


def test_one_block_turns_into_whole_days_and_back_as_the_dialog_sends_it(salon):
    block = make_block(at(MONDAY, "10:00"), at(MONDAY, "11:00"))
    whole_day = {"start": wall(MONDAY, "00:00"), "end": wall(MONDAY, "00:00"), "all_day": True}
    run("appointment.blocked_time.update", {"id": str(block.id), **whole_day})
    block.refresh_from_db()
    assert (block.all_day, block.start, block.end) == (True, at(MONDAY, "00:00"), at(TUESDAY, "00:00"))
    hours = {"start": wall(MONDAY, "10:00"), "end": wall(MONDAY, "11:00"), "all_day": False}
    run("appointment.blocked_time.update", {"id": str(block.id), **hours})
    block.refresh_from_db()
    assert (block.all_day, block.start, block.end) == (False, at(MONDAY, "10:00"), at(MONDAY, "11:00"))


@pytest.mark.parametrize("scope", ["one", "following"])
def test_a_change_that_would_end_before_it_starts_is_refused(salon, scope):
    first = lunch(salon)
    with pytest.raises(InvalidPayload) as caught:
        run("appointment.blocked_time.update", {"id": str(first.id), "start": wall(MONDAY, "15:00"), "scope": scope})
    assert set(caught.value.fields) == {"end"}
    assert [row.start for row in rows_of(first.series_id)] == [at(MONDAY, "13:00"), at(TUESDAY, "13:00")]
