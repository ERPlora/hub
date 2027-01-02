"""What the assistant reads of the repeating appointment an appointment comes from (APPOINTMENT-F11, F15, BASE-F99):
deleting one keeps its appointments, and they kept naming it by its id alone, so the assistant told as still running a
repeating appointment that no longer existed (hub#5156)."""

import datetime as dt

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.appointment.models.appointments import Appointment
from apps.appointment.queries.business import today
from base.tenancy.context import current_alias

from .conftest import HUB_DB, MONDAY, at, ctx_for, make_appointment, make_series, run

pytestmark = HUB_DB

NUMBER = "APT-TEST-0001"
LIST = ("appointment.appointment.list", {"date_from": MONDAY.isoformat()})
GET = ("appointment.appointment.get", {"number": NUMBER})


@pytest.fixture
def person(make_user):
    return ctx_for(language="es", actor=make_user("admin"))


def booked_by(salon, series, day: dt.date = MONDAY, **fields) -> Appointment:
    return make_appointment(
        salon.lucia, salon.ana, [salon.cut], at(day, "10:00"), recurring=series, occurrence_date=day, **fields
    )


def finished() -> dict:
    """A repeating appointment whose last day was yesterday."""
    return {"start_date": today() - dt.timedelta(days=60), "end_date": today() - dt.timedelta(days=1)}


STATES = {
    "active": dict,
    "paused": lambda: {"is_active": False},
    "finished": finished,
    "deleted": lambda: {"is_active": False, "deleted_at": timezone.now()},
}


#: Each state as the person reads it in Spanish: the model reads the name, never the code.
NAMES = {"active": "Activa", "paused": "En pausa", "finished": "Terminada", "deleted": "Borrada"}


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
