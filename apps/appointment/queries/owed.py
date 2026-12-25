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
    """The lines of ``appointment`` still to charge: those no sale pays. Once a check of it was charged to its last line,
    only those whose sale was voided: what the till took off that check is not owed."""
    paid, voided = Counter(charges.charged), Counter(charges.voided)
    owed = []
    for line in appointment.lines.select_related("service__tax_category").order_by("position", "id"):
        if paid[line.service_id]:
            paid[line.service_id] -= 1
        elif not charges.is_settled or voided[line.service_id]:
            owed.append(line)
    return owed
