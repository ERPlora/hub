"""What a write of Appointments takes by the words a person said, found as that write finds it (BASE-F97): the
professional of a booking, a move, a series or a blocked period, the services of a booking, a move or a series, the
customer a booking is for and the one who asks herself to cancel or move hers. Each asks for what the writes it checks
ask for, never for a permission to see that they do not ask for.
The assistant's card names what each one finds, and the write checks them with the same read before its card: words
several records fit, or none, draw no card and the model asks which one. No tool and no route: each read takes its data
by the names its writes give them."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.appointment.schemas.appointments import AppointmentRefIn
from apps.appointment.schemas.references import ServiceRefIn
from apps.appointment.schemas.said import (
    AppointmentFoundOut,
    CustomerAskingIn,
    CustomerSaidIn,
    FoundOut,
    ServicesFoundOut,
    ServicesSaidIn,
    StaffSaidIn,
)
from apps.customer.queries.said import said_customer
from apps.staff.queries.reads import resolve_member
from base.permissions import require_any

from .access import ADD_OWN, CHANGE_OWN, DELETE, MANAGE_SCHEDULE
from .booking import bookable_service, resolve_services
from .reads import appointment_label, find_appointment, start_labels

NOTHING_SAID = {"id": None, "name": ""}
#: What the writes on one appointment ask for (changing it, deleting it): the read of the one they take, any of them.
ON_AN_APPOINTMENT = (CHANGE_OWN, DELETE)
#: What booking and changing appointments ask for: the read of their services, any of them.
BOOKING = (ADD_OWN, CHANGE_OWN)
#: What booking, changing appointments and blocking time ask for: the read of their professional, any of them.
WITH_A_PROFESSIONAL = (*BOOKING, MANAGE_SCHEDULE)


@operation(
    "appointment.appointment.find",
    kind="query",
    permission=None,  # any of ON_AN_APPOINTMENT, checked below
    input=AppointmentRefIn,
    output=AppointmentFoundOut,
    ai=INTERNAL,
)
def find_said_appointment(ctx: OperationContext, data: AppointmentRefIn) -> dict:
    """The appointment a write on it takes by its number or its id, named as its card names it."""
    require_any(ctx, ON_AN_APPOINTMENT)
    appointment = find_appointment(ctx, data.id, data.number)
    return {"id": appointment.id, "label": appointment_label(appointment, start_labels(ctx, appointment.start))}


@operation(
    "appointment.staff.find",
    kind="query",
    permission=None,  # any of WITH_A_PROFESSIONAL, checked below
    input=StaffSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_staff(ctx: OperationContext, data: StaffSaidIn) -> dict:
    """The professional who takes a booking, a series or a blocked period; none said, none (a move keeps its own, a
    block is the whole business's)."""
    require_any(ctx, WITH_A_PROFESSIONAL)
    if data.staff_id is None and not data.staff:
        return NOTHING_SAID
    member = resolve_member(data.staff_id, data.staff)
    return {"id": member.id, "name": member.full_name}


@operation(
    "appointment.service.find",
    kind="query",
    permission=None,  # any of BOOKING, checked below
    input=ServiceRefIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_service(ctx: OperationContext, data: ServiceRefIn) -> dict:
    """One service of a booking, as the card names each of them."""
    require_any(ctx, BOOKING)
    service = bookable_service(data)
    return {"id": service.id, "name": service.name}


@operation(
    "appointment.service.find_all",
    kind="query",
    permission=None,  # any of BOOKING, checked below
    input=ServicesSaidIn,
    output=ServicesFoundOut,
    ai=INTERNAL,
)
def find_said_services(ctx: OperationContext, data: ServicesSaidIn) -> dict:
    """The services of a booking, a move or a series, as the write checks them all before its card; none said, none
    (a move keeps its own)."""
    require_any(ctx, BOOKING)
    services = resolve_services(data.services or [])
    return {"ids": [service.id for service in services], "names": [service.name for service in services]}


@operation(
    "appointment.customer.find",
    kind="query",
    permission=ADD_OWN,
    input=CustomerSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_customer(ctx: OperationContext, data: CustomerSaidIn) -> dict:
    """The customer a booking or a repeating appointment is for."""
    return said_customer(ctx, data.customer_id, data.customer)


@operation(
    "appointment.customer.asking",
    kind="query",
    permission=CHANGE_OWN,
    input=CustomerAskingIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_asking_customer(ctx: OperationContext, data: CustomerAskingIn) -> dict:
    """The customer who asks herself to cancel or move her appointment; none when the team does it, whatever is said:
    the write then takes no customer."""
    if not data.on_behalf_of_customer:
        return NOTHING_SAID
    return said_customer(ctx, data.customer_id, data.customer)
