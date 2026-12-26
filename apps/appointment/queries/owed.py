"""Which services of an appointment are left to charge, by what the till has charged of it (APPOINTMENT-F17)."""

from collections import Counter

from live.context import OperationContext

from apps.appointment.models.appointments import Appointment, AppointmentService
from base.operations import call

#: Sales' answer about the charges of an appointment, by name: Sales is not a requirement of this app.
SALES_OF_APPOINTMENT = "sale.sale.of_appointment"


def till_charges(ctx: OperationContext, appointment: Appointment):
    """What Sales has charged of ``appointment`` (``AppointmentSalesOut``)."""
    return call(ctx, SALES_OF_APPOINTMENT, {"appointment_id": str(appointment.id)})


def owed_lines(appointment: Appointment, charges) -> list[AppointmentService]:
    """The lines of ``appointment`` still to charge: those no sale pays. What the till took off a check it charged is not
    owed, not even once that charge is voided; and while the charge stands, only what another voided sale paid is. With no
    sale left, an appointment changed to what was taken off is owed whole."""
    paid, voided, taken_off = Counter(charges.charged), Counter(charges.voided), Counter(charges.taken_off)
    lines = list(appointment.lines.select_related("service__tax_category").order_by("position", "id"))
    owed = []
    for line in lines:
        if paid[line.service_id]:
            paid[line.service_id] -= 1
        elif voided[line.service_id]:
            voided[line.service_id] -= 1
            owed.append(line)
        elif taken_off[line.service_id]:
            taken_off[line.service_id] -= 1
        elif not charges.is_settled:
            owed.append(line)
    return owed or (lines if charges.sale_id is None else [])
