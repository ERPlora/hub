"""The repeating appointments: their list, one with its next date, and the one a write answers back."""

import datetime as dt
import uuid

import pytest
from django.utils import timezone, translation
from live.errors import NotFound

from apps.appointment.queries.series import load_series

from .conftest import HUB_DB, MONDAY, as_ctx, at, employee_linked_to, make_appointment, make_series, pin_clock, run

pytestmark = HUB_DB


def test_the_series_a_write_answers_back_carries_its_services(salon):
    said = load_series(make_series(salon).id)
    assert (said["services"], said["service_names"]) == (
        [{"service_id": salon.cut.id, "name": "Haircut"}],
        "Haircut",
    )


def test_the_series_list_searches_and_filters(salon):
    weekly = make_series(salon)
    paused = make_series(salon, frequency="monthly", day_of_week=None, is_active=False)
    page = run("appointment.recurring.list", {"search": "haircut"})
    assert {r.id for r in page.rows} == {weekly.id, paused.id}
    assert [
        r.id for r in run("appointment.recurring.list", {"is_active": False}).rows
    ] == [paused.id]
    row = run("appointment.recurring.list", {"frequency": "weekly"}).rows[0]
    assert (row.service_names, row.day_of_week, row.time) == ("Haircut", 0, dt.time(10))


def test_a_series_says_its_next_date_and_how_many_booked_appointments_an_edit_reaches(
    salon,
):
    series = make_series(salon)
    for weeks, sale in (
        (0, None),
        (1, None),
        (2, "00000000-0000-7000-8000-000000000001"),
    ):
        day = MONDAY + dt.timedelta(weeks=weeks)
        make_appointment(
            salon.lucia,
            salon.ana,
            [salon.cut],
            at(day, "10:00"),
            recurring=series,
            occurrence_date=day,
            sale_id=sale,
        )
    detail = run(
        "appointment.recurring.get",
        {"id": str(series.id), "from_date": MONDAY + dt.timedelta(weeks=1)},
    )
    assert (detail.next_date, detail.upcoming, detail.charged) == (MONDAY, 1, 1)


def test_what_an_edit_says_it_reaches_is_what_saving_it_does(salon):
    """hub#4741: charging a date completes it, and it still counts as charged; one with its check open is not charged."""
    series = make_series(salon)
    states = [{}, {"sale_id": uuid.uuid7(), "status": "completed"}, {"order_id": uuid.uuid7()}, {"status": "in_progress"}]
    for weeks, state in enumerate([*states, {}, {"status": "cancelled"}]):
        day = MONDAY + dt.timedelta(weeks=weeks)
        make_appointment(
            salon.lucia, salon.ana, [salon.cut], at(day, "10:00"), recurring=series, occurrence_date=day, **state
        )
    from_first = {"id": str(series.id), "from_date": MONDAY.isoformat()}
    said = run("appointment.recurring.get", from_first)
    assert (said.upcoming, said.charged, said.open_check, said.started) == (2, 1, 1, 1)
    saved = run("appointment.recurring.update", {**from_first, "time": "12:00"})
    assert (saved.moved, saved.charged, saved.open_check, saved.started) == (2, 1, 1, 1)
    assert saved.locked == 3


def test_an_employee_reads_their_own_series_but_not_a_colleagues_nor_a_deleted_one(
    salon, make_user
):
    own = make_series(salon, staff=salon.bea)
    theirs = make_series(salon)
    gone = make_series(salon, staff=salon.bea)
    gone.deleted_at = timezone.now()
    gone.save()
    ctx = employee_linked_to(salon.bea, make_user)
    detail = as_ctx(ctx, "appointment.recurring.get", {"id": str(own.id)})
    assert (detail.id, detail.staff_id, detail.service_names) == (
        own.id,
        salon.bea.id,
        "Haircut",
    )
    for hidden in (theirs, gone):
        with pytest.raises(NotFound) as missing:
            as_ctx(ctx, "appointment.recurring.get", {"id": str(hidden.id)})
        assert missing.value.code == "appointment.recurring_not_found"


def test_a_series_says_when_it_ends(salon):
    # hub#2063: a series of one says «After 1 appointment», never «After 1 appointments».
    make_series(salon, start_date=MONDAY - dt.timedelta(weeks=1), max_occurrences=1)
    make_series(salon, start_date=MONDAY, max_occurrences=6)
    make_series(salon, start_date=MONDAY + dt.timedelta(weeks=1), end_date=dt.date(2030, 6, 30))
    make_series(salon, start_date=MONDAY + dt.timedelta(weeks=2))

    def ends() -> list[str]:
        return [row.ends for row in run("appointment.recurring.list", {"sort": "start_date"}).rows]

    assert ends() == ["After 1 appointment", "After 6 appointments", "Jun 30, 2030", "No end"]
    with translation.override("es"):
        assert ends() == ["Tras 1 cita", "Tras 6 citas", "30 jun 2030", "Sin fin"]


def ends_by_id() -> dict:
    return {row.id: row.ends for row in run("appointment.recurring.list").rows}


def test_a_series_split_from_its_third_date_says_the_old_part_ends_the_day_before(salon, monkeypatch):
    # hub#3918: a monthly series of 6 from 4 January 2027, changed from 4 March on to another time and professional.
    pin_clock(monkeypatch, at(dt.date(2026, 12, 20), "10:00"))
    old = make_series(salon, frequency="monthly", day_of_week=None, start_date=dt.date(2027, 1, 4), max_occurrences=6)
    new = run(
        "appointment.recurring.update",
        {"id": str(old.id), "from_date": "2027-03-04", "time": "12:00", "staff": "Bea"},
    ).recurring
    assert new.id != old.id
    assert ends_by_id() == {old.id: "Mar 3, 2027", new.id: "After 4 appointments"}
    with translation.override("es"):
        assert ends_by_id() == {old.id: "3 mar 2027", new.id: "Tras 4 citas"}


def test_a_series_with_a_number_of_appointments_and_a_last_day_says_whichever_ends_it_first(salon):
    monthly = {"frequency": "monthly", "day_of_week": None, "start_date": dt.date(2027, 1, 4), "max_occurrences": 6}
    # Its last day is the day before its sixth date: it ends one appointment short, on that day.
    by_date = make_series(salon, **monthly, end_date=dt.date(2027, 6, 3))
    by_number = make_series(salon, **monthly, end_date=dt.date(2027, 12, 31))
    # Its sixth date is its last day: the number says it.
    both_at_once = make_series(salon, **monthly, end_date=dt.date(2027, 6, 4))
    assert ends_by_id() == {
        by_date.id: "Jun 3, 2027",
        by_number.id: "After 6 appointments",
        both_at_once.id: "After 6 appointments",
    }
