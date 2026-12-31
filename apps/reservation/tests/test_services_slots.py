"""Writes of the book's time slots (``reservation.time_slot.*``)."""

import pytest
from django.utils import translation
from live.errors import NotFound, PermissionDenied

from apps.reservation.models import TimeSlot

from .conftest import EMPLOYEE, HUB_DB, MANAGER, ctx_for, events, refusal, run

pytestmark = HUB_DB


def test_a_manager_creates_and_removes_slots_that_do_not_overlap():
    manager = ctx_for(MANAGER)
    lunch = run(
        "reservation.time_slot.create",
        {"day_of_week": 3, "start_time": "13:00", "end_time": "16:00"},
        manager,
    )
    assert (lunch.max_reservations, lunch.max_covers) == (10, None)
    error = refusal(
        lambda: run(
            "reservation.time_slot.create",
            {"day_of_week": 3, "start_time": "15:30", "end_time": "17:00"},
            manager,
        )
    )
    assert (error.code, error.message) == (
        "reservation.slot_overlaps",
        "That slot overlaps another one of the same day (1:00\u202fPM–4:00\u202fPM).",
    )
    assert (
        run(
            "reservation.time_slot.create",
            {
                "day_of_week": 3,
                "start_time": "16:00",
                "end_time": "18:00",
                "max_covers": 30,
            },
            manager,
        ).max_covers
        == 30
    )
    run(
        "reservation.time_slot.delete",
        {"day_of_week": 3, "start_time": "13:00"},
        manager,
    )
    assert TimeSlot.objects.get(pk=lunch.id).is_deleted is True
    assert (
        run(
            "reservation.time_slot.create",
            {"day_of_week": 3, "start_time": "13:00", "end_time": "16:00"},
            manager,
        ).id
        != lunch.id
    )
    assert events() == [
        "reservation.time_slot.created",
        "reservation.time_slot.created",
        "reservation.time_slot.deleted",
        "reservation.time_slot.created",
    ]
    with pytest.raises(PermissionDenied):
        run(
            "reservation.time_slot.create",
            {"day_of_week": 4, "start_time": "13:00", "end_time": "16:00"},
            ctx_for(EMPLOYEE),
        )


def test_a_missing_slot_is_not_found():
    with pytest.raises(NotFound) as caught:
        run("reservation.time_slot.delete", {"day_of_week": 3, "start_time": "13:00"})
    assert caught.value.code == "reservation.slot_not_found"


def test_an_overlapping_slot_is_told_with_the_hours_as_the_readers_language_writes_them():
    """The screens write the slot's hours in 12 hours in English and in 24 in Spanish: so does the refusal."""
    manager = ctx_for(MANAGER)
    run("reservation.time_slot.create", {"day_of_week": 3, "start_time": "20:00", "end_time": "23:30"}, manager)
    overlapping = {"day_of_week": 3, "start_time": "20:30", "end_time": "22:00"}
    with translation.override("es"):
        error = refusal(lambda: run("reservation.time_slot.create", overlapping, manager))
    assert error.message == error.fields["start_time"] == "Esa franja se pisa con otra del mismo día (20:00–23:30)."
    error = refusal(lambda: run("reservation.time_slot.create", overlapping, manager))
    assert error.message == "That slot overlaps another one of the same day (8:00\u202fPM–11:30\u202fPM)."
