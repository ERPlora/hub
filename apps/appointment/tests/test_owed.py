"""Which services of an appointment are left to charge, by what the till answers of it (APPOINTMENT-F17)."""

from types import SimpleNamespace

import pytest

from apps.appointment.models.appointments import Appointment
from apps.appointment.queries.owed import owed_lines

from .conftest import HUB_DB
from .write_checks import book

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]


@pytest.mark.parametrize(
    ("settled", "charged", "voided", "owed"),
    [
        (False, [], [], ["cut", "colour"]),
        (False, ["cut"], [], ["colour"]),
        (False, [], ["cut"], ["cut", "colour"]),
        (True, ["cut", "colour"], [], []),
        # The till took the colour off the check before charging it.
        (True, ["cut"], [], []),
        # A check linked at the till that charged something else.
        (True, [], [], []),
        (True, ["colour"], ["cut"], ["cut"]),
        # Voided and charged again; then voided a second time.
        (True, ["colour", "cut"], ["cut"], []),
        (True, ["colour"], ["cut", "cut"], ["cut"]),
        (False, [], ["cut", "colour"], ["cut", "colour"]),
    ],
)
def test_what_no_sale_pays_is_owed(salon, settled, charged, voided, owed):
    booked = book(salon, services=[{"service_id": str(salon.cut.id)}, {"service_id": str(salon.colour.id)}])
    ids = {"cut": salon.cut.id, "colour": salon.colour.id}
    charges = SimpleNamespace(
        is_settled=settled, charged=[ids[name] for name in charged], voided=[ids[name] for name in voided]
    )
    lines = owed_lines(Appointment.objects.get(pk=booked.id), charges)
    assert [line.service_id for line in lines] == [ids[name] for name in owed]
