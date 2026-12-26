"""What the till has charged of an appointment, by its services: Appointments asks it by name to know whether the
appointment is charged whole and which of its services are left to charge (APPOINTMENT-F17). It answers ids only, whoever
charged them, to whoever may open the appointment's check: a part charged by a colleague is paid all the same."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.sale.models.orders import Order, OrderLine
from apps.sale.models.sales import Sale
from apps.sale.schemas.appointment_sales import AppointmentSalesIn, AppointmentSalesOut


@operation(
    "sale.sale.of_appointment",
    kind="query",
    permission="sale.add_sale",
    input=AppointmentSalesIn,
    output=AppointmentSalesOut,
    ai=INTERNAL,
)
def sales_of_appointment(ctx: OperationContext, params: AppointmentSalesIn) -> dict:
    sales = Sale.objects.filter(appointment_id=params.appointment_id)
    kept = sales.exclude(status=Sale.Status.VOIDED)
    lines = OrderLine.objects.exclude(service_id=None).order_by("sale__created_at", "position", "id")
    taken_off = lines.filter(
        order__appointment_id=params.appointment_id, order__status=Order.Status.COMPLETED, removed_at__isnull=False
    )
    return {
        "is_open": Order.objects.filter(appointment_id=params.appointment_id, status=Order.Status.OPEN).exists(),
        "is_settled": kept.filter(order__status=Order.Status.COMPLETED).exists(),
        "sale_id": kept.order_by("-created_at", "-id").values_list("id", flat=True).first(),
        "charged": list(lines.filter(sale__in=kept).values_list("service_id", flat=True)),
        "voided": list(lines.filter(sale__in=sales.filter(status=Sale.Status.VOIDED)).values_list("service_id", flat=True)),
        "taken_off": list(taken_off.values_list("service_id", flat=True)),
    }
