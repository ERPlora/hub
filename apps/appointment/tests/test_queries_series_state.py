"""How the repeating appointment an appointment comes from stands (APPOINTMENT-F15)."""

import datetime as dt

import pytest
from django.utils import timezone

from apps.appointment.queries.business import today
from apps.appointment.queries.series_state import series_state

from .conftest import HUB_DB, make_series

pytestmark = HUB_DB


def daily(salon, **fields):
    """A repeating appointment of every day since a month ago; ``end_date`` in days from today."""
    if "end_date" in fields:
        fields["end_date"] = today() + dt.timedelta(days=fields["end_date"])
    start = today() - dt.timedelta(days=30)
    return make_series(salon, frequency="daily", day_of_week=None, start_date=start, **fields)


@pytest.mark.parametrize(
    ("fields", "state"),
    [
        ({}, "active"),
        ({"is_active": False}, "paused"),
        ({"end_date": 0}, "active"),
        ({"end_date": -1}, "finished"),
        ({"end_date": -1, "is_active": False}, "finished"),
        ({"max_occurrences": 30}, "finished"),
        ({"max_occurrences": 31}, "active"),
    ],
    ids=["no-end", "paused", "last-day-today", "over", "paused-and-over", "last-date-yesterday", "last-date-today"],
)
def test_it_is_finished_once_it_has_no_date_from_today_on(salon, fields, state):
    assert series_state(daily(salon, **fields)) == state


@pytest.mark.parametrize("fields", [{}, {"end_date": -1}, {"is_active": False}], ids=["active", "over", "paused"])
def test_a_deleted_one_is_deleted_however_it_stood(salon, fields):
    assert series_state(daily(salon, deleted_at=timezone.now(), **fields)) == "deleted"


def test_an_appointment_of_none_has_no_state():
    assert series_state(None) is None
