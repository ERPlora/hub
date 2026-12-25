"""What ``sale.sale.of_appointment`` takes: one appointment, by its id."""

import uuid

import pytest
from pydantic import ValidationError

from apps.sale.schemas.appointment_sales import AppointmentSalesIn


def test_it_is_asked_about_one_appointment():
    visit = uuid.uuid7()
    assert AppointmentSalesIn.model_validate({"appointment_id": str(visit)}).appointment_id == visit
    with pytest.raises(ValidationError):
        AppointmentSalesIn.model_validate({})
