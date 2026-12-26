"""Which services of an appointment are left to charge, by what the till answers of it (APPOINTMENT-F17)."""

import uuid
from types import SimpleNamespace

import pytest

from apps.appointment.models.appointments import Appointment
from apps.appointment.queries.owed import owed_lines

from .conftest import HUB_DB
from .write_checks import book

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]


@pytest.mark.parametrize(
    ("settled", "charged", "voided", "taken_off", "owed"),
    [
        (False, [], [], [], ["cut", "colour"]),
        (False, ["cut"], [], [], ["colour"]),
        (False, [], ["cut"], [], ["cut", "colour"]),
        (True, ["cut", "colour"], [], [], []),
        # The till took the colour off the check before charging it.
        (True, ["cut"], [], [], []),
        # A check linked at the till that charged something else.
        (True, [], [], [], []),
        (True, ["colour"], ["cut"], [], ["cut"]),
        # Voided and charged again; then voided a second time.
        (True, ["colour", "cut"], ["cut"], [], []),
        (True, ["colour"], ["cut", "cut"], [], ["cut"]),
        (False, [], ["cut", "colour"], [], ["cut", "colour"]),
        # The colour taken off a check whose only charge was voided afterwards.
        (False, [], ["cut"], ["colour"], ["cut"]),
        # Taken off, put back, charged and voided: it is owed like any other.
        (False, [], ["cut", "colour"], ["colour"], ["cut", "colour"]),
        # Nothing charged stands and the appointment is now what was taken off.
        (False, [], [], ["cut", "colour"], ["cut", "colour"]),
    ],
)
def test_what_no_sale_pays_is_owed(salon, settled, charged, voided, taken_off, owed):
    booked = book(salon, services=[{"service_id": str(salon.cut.id)}, {"service_id": str(salon.colour.id)}])
    ids = {"cut": salon.cut.id, "colour": salon.colour.id}
    charges = SimpleNamespace(
        is_settled=settled,
        sale_id=uuid.uuid7() if settled or charged else None,
        charged=[ids[name] for name in charged],
        voided=[ids[name] for name in voided],
        taken_off=[ids[name] for name in taken_off],
    )
    lines = owed_lines(Appointment.objects.get(pk=booked.id), charges)
    assert [line.service_id for line in lines] == [ids[name] for name in owed]
