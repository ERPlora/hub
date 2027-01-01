"""The appointments: the agenda's list, one of them, its history, a customer's, and the counters."""

from django.db.models import Exists, OuterRef
from live.context import OperationContext
from live.operations import operation

from apps.appointment.models.appointments import Appointment, AppointmentService, History
from apps.appointment.schemas.agenda import AppointmentListIn, AppointmentPage
from apps.appointment.schemas.appointments import (
    AppointmentOut,
    AppointmentRefIn,
    CountForServiceIn,
    CountOut,
    ForCustomerIn,
    HistoryIn,
    HistoryPage,
    VisitPage,
)
from apps.appointment.schemas.fields import NoIn, PageIn
from apps.customer.queries.reads import find_customer
from apps.service.queries import catalog
from apps.staff.queries.reads import resolve_member
from base.business import business_zone, zone_name
from base.ordering import list_order_for
from base.text_search import contains_text

from .access import VIEW_OWN, for_caller
from .business import day_bounds, now
from .reads import MOVABLE, S, _page, appointments, detail, find_appointment, row

APPOINTMENT_ORDER = {
    "start": ("start",),
    "number": ("number",),
    "customer_name": ("customer_name",),
    "staff_name": ("staff_name",),
    "status": ("status",),
}


@operation(
    "appointment.appointment.list",
    kind="query",
    permission=VIEW_OWN,
    input=AppointmentListIn,
    output=AppointmentPage,
    expose_api=True,
)
def list_appointments(ctx: OperationContext, params: AppointmentListIn) -> dict:
    """Lists the appointments of one business day or a range of days: customer, services, professional, status and
    whether they are charged. It filters by professional, status, customer or a search text. Contact details and
    notes are in appointment.appointment.get; all the appointments of one customer, in
    appointment.appointment.list_for_customer."""
    start, end = day_bounds(params.date_from, params.date_to)
    rows = appointments(ctx).filter(start__gte=start, start__lt=end)
    if params.staff_id or params.staff:
        rows = rows.filter(staff=resolve_member(params.staff_id, params.staff))
    if params.unassigned is not None:
        rows = rows.filter(staff__isnull=params.unassigned)
    if params.customer_id:
        rows = rows.filter(customer_id=params.customer_id)
    if params.status:
        rows = rows.filter(status=params.status)
    if params.search:
        text = params.search
        named = AppointmentService.objects.filter(contains_text(text, "name"), appointment=OuterRef("pk"))
        rows = rows.filter(contains_text(text, "number", "customer_name") | Exists(named))
    page = _page(
        rows.order_by(*list_order_for(params.sort, columns=APPOINTMENT_ORDER)),
        params.limit,
        params.offset,
        row,
    )
    return {**page, "timezone": zone_name()}


@operation(
    "appointment.appointment.get",
    kind="query",
    permission=VIEW_OWN,
    input=AppointmentRefIn,
    output=AppointmentOut,
    expose_api=True,
)
def get_appointment(ctx: OperationContext, data: AppointmentRefIn) -> dict:
    """One appointment, by its id or its number (APT-…), with the customer's contact, its services, its notes and
    its charge."""
    return detail(ctx, find_appointment(ctx, data.id, data.number))


@operation(
    "appointment.appointment.history",
    kind="query",
    permission=VIEW_OWN,
    input=HistoryIn,
    output=HistoryPage,
    expose_api=True,
)
def appointment_history(ctx: OperationContext, data: HistoryIn) -> dict:
    """The history of one appointment: every change, when, who did it (or that the customer asked) and what changed
    (time, professional, service, status, charge)."""
    appointment = find_appointment(ctx, data.id, data.number)
    rows = History.objects.filter(appointment=appointment).order_by("at", "id")

    def out(line: History) -> dict:
        return {
            "id": line.id,
            "action": line.action,
            "at": line.at.astimezone(business_zone()),
            "actor": line.actor,
            "by_customer": line.by_customer,
            "reason": line.reason,
            "old_value": line.old_value,
            "new_value": line.new_value,
        }

    return _page(rows, data.limit, data.offset, out)


@operation(
    "appointment.appointment.list_for_customer",
    kind="query",
    permission=VIEW_OWN,
    input=ForCustomerIn,
    output=VisitPage,
    expose_api=True,
)
def list_for_customer(ctx: OperationContext, params: ForCustomerIn) -> dict:
    """A customer's appointments, the newest first, or only the ones still to come (upcoming), the next one first.
    Each has its services, professional, status and the visit's notes (the internal one may hold a colour formula).
    It needs no dates."""
    customer = find_customer(
        ctx,
        params.customer_id, params.customer, live=params.customer_id is None
    )
    rows = appointments(ctx).filter(customer=customer).order_by("-start", "-id")
    if params.upcoming:
        rows = rows.filter(status__in=MOVABLE, end__gt=now()).order_by("start", "id")
    return _page(
        rows,
        params.limit,
        params.offset,
        lambda item: for_caller(
            ctx,
            {**row(item), "notes": item.notes, "internal_notes": item.internal_notes},
        ),
    )


@operation(
    "appointment.appointment.count_active_for_service",
    kind="query",
    permission=VIEW_OWN,
    input=CountForServiceIn,
    output=CountOut,
    expose_api=True,
)
def count_active_for_service(ctx: OperationContext, data: CountForServiceIn) -> dict:
    """How many upcoming appointments (pending or confirmed) carry a service, and when the first one is. It is what
    to warn about before archiving the service."""
    service = catalog.find_service(data.service_id, data.service)
    rows = Appointment.objects.filter(
        deleted_at__isnull=True, status__in=MOVABLE, start__gte=now(), lines__service=service
    ).distinct()
    first = rows.order_by("start", "id").first()
    return {
        "count": rows.count(),
        "earliest": first.start.astimezone(business_zone()) if first else None,
    }


@operation(
    "appointment.appointment.count_to_confirm",
    kind="query",
    permission=VIEW_OWN,
    input=NoIn,
    output=CountOut,
    expose_api=True,
)
def count_to_confirm(ctx: OperationContext, data: NoIn) -> dict:
    """How many upcoming appointments are still pending: the business has not confirmed them yet."""
    rows = _to_confirm(ctx)
    first = rows.first()
    return {
        "count": rows.count(),
        "earliest": first.start.astimezone(business_zone()) if first else None,
    }


@operation(
    "appointment.appointment.list_to_confirm",
    kind="query",
    permission=VIEW_OWN,
    input=PageIn,
    output=AppointmentPage,
    not_for_models="system",
)
def list_to_confirm(ctx: OperationContext, params: PageIn) -> dict:
    page = _page(_to_confirm(ctx), params.limit, params.offset, row)
    return {**page, "timezone": zone_name()}


def _to_confirm(ctx: OperationContext):
    """The bookings still waiting for confirmation, of any day, soonest first: what «N to confirm» counts and lists."""
    return appointments(ctx).filter(status=S.PENDING, start__gte=now()).order_by("start", "id")
