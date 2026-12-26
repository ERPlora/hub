"""What the tests of an appointment's check share: opening it from the agenda, charging, taking off and voiding at the
till with the real Sales app, and telling Appointments of it as the relay does."""

from live.models import OutboxEvent

from apps.appointment import events
from apps.sale.models.orders import Order

from .conftest import run

FROM_APPOINTMENT = "sale.sale.created_from_appointment"
CHECK_CLOSED = "sale.order.completed"


def deliver(name: str):
    """Hands the newest event ``name`` to Appointments, as the relay does; its reaction's answer."""
    return events.deliver(OutboxEvent.objects.filter(name=name).latest("id"))


def open_check(visit):
    return run("appointment.appointment.charge", {"id": str(visit.id)}).order_id


def names_on(order_id) -> list[str]:
    """The services left to charge on a check."""
    return list(
        Order.objects.get(pk=order_id).lines.live().unpaid().order_by("position", "id").values_list("name", flat=True)
    )


def pay(order_id, *names: str, tell: bool = True):
    """Charges the lines ``names`` of the check (all that is left without them) and tells Appointments."""
    chosen = Order.objects.get(pk=order_id).lines.live().unpaid().filter(name__in=names)
    sale = run(
        "sale.sale.complete",
        {
            "idempotency_key": f"part-{order_id}-{'-'.join(names) or 'rest'}",
            "order_id": str(order_id),
            "line_ids": [str(line.id) for line in chosen],
            "payments": [{"method": "card"}],
        },
    )
    if tell:
        deliver(FROM_APPOINTMENT)
    return sale


def void(sale, *, tell: bool = True):
    run("sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong card"})
    if tell:
        deliver("sale.sale.voided")


def read(visit):
    return run("appointment.appointment.get", {"id": str(visit.id)})


def take_off(order_id, name: str, *, tell: bool = True):
    """Removes the unpaid line ``name`` of the check at the till; the check as the till answers it."""
    line = Order.objects.get(pk=order_id).lines.live().unpaid().get(name=name)
    order = run("sale.order.remove_line", {"order_id": str(order_id), "line_id": str(line.id)})
    if tell and order.status == "completed":
        deliver(CHECK_CLOSED)
    return order
