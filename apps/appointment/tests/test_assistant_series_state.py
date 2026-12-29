"""What the assistant reads of the repeating appointment an appointment comes from (APPOINTMENT-F11, F15, BASE-F99):
deleting one keeps its appointments, and they kept naming it by its id alone, so the assistant told as still running a
repeating appointment that no longer existed (hub#5156)."""

import datetime as dt
import json

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.appointment.models.appointments import Appointment
from apps.appointment.queries.business import today
from base.tenancy.context import current_alias
from base.tests.test_assistant_yes_for_its_card import turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, MONDAY, at, ctx_for, make_appointment, make_series, run

pytestmark = HUB_DB

NUMBER = "APT-TEST-0001"
LIST = ("appointment.appointment.list", {"date_from": MONDAY.isoformat()})
FOR_CUSTOMER = ("appointment.appointment.list_for_customer", {"customer": "Lucía"})
GET = ("appointment.appointment.get", {"number": NUMBER})


@pytest.fixture
def person(make_user):
    return ctx_for(language="es", actor=make_user("admin"))


def booked_by(salon, series, day: dt.date = MONDAY, **fields) -> Appointment:
    return make_appointment(
        salon.lucia, salon.ana, [salon.cut], at(day, "10:00"), recurring=series, occurrence_date=day, **fields
    )


def heard(person, read: tuple[str, dict]) -> dict:
    """The appointment as the model reads it in the answer of ``read``."""
    answer = json.loads(turn_as(person, call(*read))["append"][0]["content"])
    return answer["rows"][0] if "rows" in answer else answer


def finished() -> dict:
    """A repeating appointment whose last day was yesterday."""
    return {"start_date": today() - dt.timedelta(days=60), "end_date": today() - dt.timedelta(days=1)}


STATES = {
    "active": dict,
    "paused": lambda: {"is_active": False},
    "finished": finished,
    "deleted": lambda: {"is_active": False, "deleted_at": timezone.now()},
}


@pytest.mark.parametrize("read", [LIST, FOR_CUSTOMER, GET], ids=lambda read: read[0].rpartition(".")[2])
@pytest.mark.parametrize("state", STATES)
def test_an_appointment_says_how_its_repeating_appointment_stands(salon, person, state, read):
    series = make_series(salon, **STATES[state]())
    booked_by(salon, series, number=NUMBER)
    row = heard(person, read)
    assert (row["recurring_id"], row["recurring_state"]) == (str(series.id), state)


@pytest.mark.parametrize(
    ("state", "name"), [("active", "Activa"), ("paused", "En pausa"), ("finished", "Terminada"), ("deleted", "Borrada")]
)
def test_the_model_reads_the_state_in_the_persons_language(salon, person, state, name):
    booked_by(salon, make_series(salon, **STATES[state]()), number=NUMBER)
    assert heard(person, GET)["screen_names"]["recurring_state"] == {state: name}


@pytest.mark.parametrize("read", [LIST, FOR_CUSTOMER, GET], ids=lambda read: read[0].rpartition(".")[2])
def test_an_appointment_of_no_repeating_one_says_none(salon, person, read):
    make_appointment(salon.lucia, salon.ana, [salon.cut], at(MONDAY, "10:00"), number=NUMBER)
    row = heard(person, read)
    assert (row["recurring_id"], row["recurring_state"]) == (None, None)


@pytest.mark.parametrize(
    ("fields", "state"),
    [
        ({"is_active": False, **{"end_date": "yesterday"}}, "finished"),
        ({"end_date": "today"}, "active"),
        ({"max_occurrences": 2}, "finished"),
        ({"max_occurrences": 1000}, "active"),
    ],
    ids=["paused-and-over", "last-day-today", "all-its-dates-gone", "dates-left"],
)
def test_it_is_finished_once_it_has_no_date_from_today_on(salon, person, fields, state):
    days = {"yesterday": today() - dt.timedelta(days=1), "today": today()}
    fields = {name: days.get(value, value) for name, value in fields.items()}
    series = make_series(salon, frequency="daily", day_of_week=None, start_date=today() - dt.timedelta(days=30), **fields)
    booked_by(salon, series, number=NUMBER)
    assert heard(person, GET)["recurring_state"] == state


def test_once_the_assistant_deletes_it_its_appointments_say_so_before_they_are_deleted(salon, person):
    series = make_series(salon)
    booked = booked_by(salon, series, number=NUMBER)
    assert heard(person, FOR_CUSTOMER)["recurring_state"] == "active"
    yes_to_its_card(person, "appointment.recurring.delete", {"id": str(series.id)})
    assert heard(person, FOR_CUSTOMER)["recurring_state"] == "deleted"
    deleted = yes_to_its_card(person, "appointment.appointment.bulk_delete", {"ids": [str(booked.id)]})
    assert json.loads(deleted["append"][0]["content"]) == {"deleted": [str(booked.id)]}


@pytest.mark.parametrize("state", STATES)
def test_cancelling_one_says_it_too(salon, person, state):
    booked_by(salon, make_series(salon, **STATES[state]()), number=NUMBER)
    plan = yes_to_its_card(person, "appointment.appointment.cancel", {"number": NUMBER})
    assert json.loads(plan["append"][0]["content"])["recurring_state"] == state


@pytest.mark.parametrize("name", ["appointment.appointment.list", "appointment.appointment.list_for_customer"])
def test_a_list_reads_them_all_at_once(salon, name):
    asked = {"date_from": MONDAY, "date_to": MONDAY + dt.timedelta(days=6)}
    if name.endswith("for_customer"):
        asked = {"customer_id": salon.lucia.id}

    def queries() -> int:
        with CaptureQueriesContext(connections[current_alias()]) as captured:
            run(name, asked)
        return len(captured)

    booked_by(salon, make_series(salon))
    queries()  # The first run also reads what the business keeps in memory (its settings, its zone).
    one = queries()
    for days in range(1, 5):
        booked_by(salon, make_series(salon), MONDAY + dt.timedelta(days=days))
    assert queries() == one
