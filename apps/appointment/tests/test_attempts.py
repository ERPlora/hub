"""A repeating appointment or a blocked time sent twice by the same attempt (APPOINTMENT-F12, F16): the answer of the
first was lost on its way, and the window sends it again with its key. The retry gets what the first made: one series
whose dates are booked once, and one block, or one block per date when it repeats."""

import pytest
from live.errors import Conflict, NotFound

from apps.appointment.models.appointments import Appointment
from apps.appointment.models.blocked_times import BlockedTime, BlockedTimeSeries
from apps.appointment.models.series import Recurring

from .conftest import HUB_DB, MONDAY, TUESDAY, run, wall
from .write_checks import events

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]
KEY = "attempt-0190c5a0-0041"


def create_series(salon, **more):
    return run(
        "appointment.recurring.create",
        {
            "customer_id": str(salon.lucia.id),
            "services": [{"service_id": str(salon.cut.id)}],
            "staff_id": str(salon.ana.id),
            "frequency": "weekly",
            "start_date": MONDAY.isoformat(),
            "time": "10:00",
            "max_occurrences": 3,
            **more,
        },
    )


def block(**more):
    return run(
        "appointment.blocked_time.create",
        {"title": "Training", "block_type": "meeting", "start": wall(MONDAY, "09:30"), "end": wall(MONDAY, "10:00"),
         **more},
    )


DAILY = {"repeat": {"frequency": "daily", "until": TUESDAY.isoformat()}}


def test_a_series_created_again_by_the_same_attempt_is_created_once_and_its_dates_are_booked_once(salon):
    first = create_series(salon, attempt_key=KEY)
    again = create_series(salon, attempt_key=KEY)
    assert first.booked == 3
    assert (again.recurring.id, again.booked, again.already_booked, again.skipped) == (first.recurring.id, 0, 3, [])
    assert (Recurring.objects.count(), Appointment.objects.count()) == (1, 3)
    assert len(events("appointment.recurring.created")) == 1


def test_a_series_without_a_key_or_with_another_is_another_series(salon):
    create_series(salon, attempt_key=KEY)
    create_series(salon, attempt_key=f"{KEY}-other")
    create_series(salon)
    assert Recurring.objects.count() == 3


def test_a_series_deleted_since_is_not_created_a_second_time(salon):
    first = create_series(salon, attempt_key=KEY)
    run("appointment.recurring.delete", {"id": str(first.recurring.id)})
    with pytest.raises(NotFound) as gone:
        create_series(salon, attempt_key=KEY)
    assert gone.value.code == "appointment.recurring_not_found"
    assert Recurring.objects.count() == 1


def test_the_key_of_a_series_with_other_content_is_refused_naming_the_series_made(salon):
    create_series(salon, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create_series(salon, time="11:00", attempt_key=KEY)
    assert refused.value.code == "appointment.attempt_key_reused"
    assert refused.value.message == (
        "The repeating appointment for Lucía Pérez was already created, as it was before your latest changes. Find it "
        "in Repeating: creating it again creates another one."
    )
    assert Recurring.objects.count() == 1


@pytest.mark.parametrize("repeat", [{}, DAILY], ids=["once", "repeating"])
def test_a_block_made_again_by_the_same_attempt_is_made_once(salon, repeat):
    first = block(attempt_key=KEY, **repeat)
    again = block(attempt_key=KEY, **repeat)
    assert (again.id, again.title, again.series_id) == (first.id, "Training", first.series_id)
    assert BlockedTime.objects.count() == (2 if repeat else 1)
    assert BlockedTimeSeries.objects.count() == (1 if repeat else 0)
    assert len(events("appointment.blocked_time.created")) == 1


def test_a_block_without_a_key_or_with_another_is_another_block(salon):
    block(attempt_key=KEY)
    block(attempt_key=f"{KEY}-other")
    block()
    assert BlockedTime.objects.count() == 3


def test_a_block_made_once_and_sent_again_repeating_is_refused_and_repeats_nothing(salon):
    block(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        block(attempt_key=KEY, **DAILY)
    assert refused.value.code == "appointment.attempt_key_reused"
    assert (BlockedTime.objects.count(), BlockedTimeSeries.objects.count()) == (1, 0)


def test_the_key_of_a_block_with_other_content_is_refused_naming_the_block_made(salon):
    block(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        block(title="Meeting", attempt_key=KEY)
    assert refused.value.code == "appointment.attempt_key_reused"
    assert refused.value.message == (
        "The block Training was already made, as it was before your latest changes. Find it in the agenda: blocking "
        "the time again makes another block."
    )
    assert BlockedTime.objects.count() == 1
