"""What the till has charged of an appointment, by its services: Appointments asks it by name to know whether the
appointment is charged whole and which of its services are left to charge (APPOINTMENT-F17). It answers ids only, whoever
charged them, to whoever may open the appointment's check: a part charged by a colleague is paid all the same."""

from collections import defaultdict
from uuid import UUID

from django.db.models import Q
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.sale.models.orders import Order, OrderLine
from apps.sale.models.sales import Sale
from apps.sale.schemas.appointment_sales import AppointmentSalesIn, AppointmentSalesOut

VOIDED_SALE, VOIDED_CHECK = "sale", "check"


def appointments_of(order: Order, lines=None) -> list[UUID]:
    """The appointments the ``lines`` of a check charge (all of them without ``lines``), its own one first."""
    named = [line.appointment_id or order.appointment_id for line in (order.lines.all() if lines is None else lines)]
    if lines is None:
        named.insert(0, order.appointment_id)
    return sorted(dict.fromkeys(filter(None, named)), key=lambda owner: owner != order.appointment_id)


def _check_with_something_left(appointment_id: UUID) -> UUID | None:
    """The open check with something of an appointment left to charge: its own one before those it was split into."""
    left = OrderLine.objects.of_appointment(appointment_id).live().unpaid().filter(order__status=Order.Status.OPEN)
    checks = left.order_by("created_at", "position", "id").values_list("order_id", "order__appointment_id")
    return next(iter(sorted(checks, key=lambda check: check[1] != appointment_id)), (None,))[0]


def open_check_of(appointment_id: UUID) -> Order | None:
    """The open check of an appointment: the one with something of it left to charge or, with nothing left, its own (one
    at a time: ``sale_order_one_open_per_appointment``)."""
    if left := _check_with_something_left(appointment_id):
        return Order.objects.get(pk=left)
    return Order.objects.filter(
        appointment_id=appointment_id, status=Order.Status.OPEN, source=Order.Source.POS
    ).first()


@operation(
    "sale.sale.of_appointment",
    kind="query",
    permission="sale.add_sale",
    input=AppointmentSalesIn,
    output=AppointmentSalesOut,
    ai=INTERNAL,
)
def sales_of_appointment(ctx: OperationContext, params: AppointmentSalesIn) -> dict:
    lines = OrderLine.objects.of_appointment(params.appointment_id).select_related("order", "sale")
    lines = list(lines.order_by("created_at", "position", "id"))
    left_on = _check_with_something_left(params.appointment_id)
    sales = Sale.objects.filter(Q(appointment_id=params.appointment_id) | Q(pk__in={line.sale_id for line in lines} - {None}))
    kept = sales.exclude(status=Sale.Status.VOIDED).order_by("-created_at", "-id").values_list("id", flat=True).first()
    undone = _undone(lines)
    was_charged = kept is not None or sales.exists()
    services = [line for line in lines if line.service_id]
    return {
        "open_order_id": left_on,
        "is_settled": kept is not None and left_on is None and not undone[VOIDED_CHECK],
        "sale_id": kept,
        "charged": [line.service_id for line in services if line.sale and line.sale.status != Sale.Status.VOIDED],
        "voided": undone[VOIDED_SALE],
        "taken_off": [line.service_id for line in services if was_charged and _taken_off(line)],
    }


def _on_a_voided_check(line: OrderLine) -> bool:
    """Left unpaid on a check that was voided; one joined with another ends voided too, its lines on the other."""
    return line.sale is None and line.order.status == Order.Status.VOIDED and line.order.merged_into_id is None


def _taken_off(line: OrderLine) -> bool:
    return line.sale is None and not line.is_live and not _on_a_voided_check(line)


def _undone(lines: list[OrderLine]) -> dict[str, list[UUID]]:
    """The services whose sale or whose check was voided, but for those a line put in afterwards took the place of: that
    later line says what became of the service (charged, left or taken off)."""
    waiting = defaultdict(list)
    for line in lines:
        if line.service_id is None:
            continue
        replaced = next((undone for undone in waiting[line.service_id] if undone[0] <= line.created_at), None)
        if replaced:
            waiting[line.service_id].remove(replaced)
        if line.sale is not None and line.sale.status == Sale.Status.VOIDED:
            waiting[line.service_id].append((line.sale.voided_at, VOIDED_SALE))
        elif _on_a_voided_check(line):
            waiting[line.service_id].append((line.order.closed_at, VOIDED_CHECK))
    undone = {VOIDED_SALE: [], VOIDED_CHECK: []}
    for service_id, left in waiting.items():
        for _moment, what in left:
            undone[what].append(service_id)
    return undone
