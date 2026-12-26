"""What the tests of the appointment app's writes share: booking Lucía's cut with Ana, once or every week, the events
in the outbox, the history of an appointment, and that a refusal leaves no trace."""

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.appointment.models.appointments import Appointment, History
from apps.tax.models import TaxCategory

from .conftest import MONDAY, make_customer, make_member, make_service, run, wall


def book(salon, start="10:00", day=MONDAY, **extra):
    data = {
        "customer_id": str(salon.lucia.id),
        "services": [{"service_id": str(salon.cut.id)}],
        "staff_id": str(salon.ana.id),
        "start": wall(day, start),
        **extra,
    }
    return run("appointment.appointment.create", data)


def weekly_cuts(salon, **extra) -> dict:
    """What creating Lucía's weekly cut with Ana sends: from Monday, at 10:00."""
    return {
        "customer_id": str(salon.lucia.id),
        "services": [{"service_id": str(salon.cut.id)}],
        "staff_id": str(salon.ana.id),
        "frequency": "weekly",
        "start_date": MONDAY.isoformat(),
        "time": "10:00",
        **extra,
    }


def book_cut_and_colour(*, colour_price: int):
    """Lucía's appointment with Ana for a cut of 20,00 and a colour, both charged with the taxes Sales knows."""
    generic = TaxCategory.objects.get(key="service.generic")
    make_service("Haircut", price=2000, duration=30, tax=generic)
    make_service("Colour", price=colour_price, duration=60, tax=generic)
    make_customer("Lucía Pérez")
    make_member("Ana", "López")
    return run(
        "appointment.appointment.create",
        {
            "customer": "Lucía Pérez",
            "services": [{"service": "Haircut"}, {"service": "Colour"}],
            "staff": "Ana",
            "start": wall(MONDAY, "10:00"),
        },
    )


def till_sale(appointment_id):
    """A sale of the till that charged the appointment's check to its last line."""
    from apps.sale.models.orders import Order
    from apps.sale.models.sales import Sale

    order = Order.objects.create(status=Order.Status.COMPLETED, appointment_id=appointment_id)
    return Sale.objects.create(
        number=f"T-{order.id}"[:24],
        business_day=MONDAY,
        sequence=1,
        order=order,
        appointment_id=appointment_id,
        currency="EUR",
        idempotency_key=f"till-{order.id}",
    )


def void_at_the_till(sale) -> None:
    sale.status = "voided"
    sale.save(update_fields=["status"])


def events(name: str) -> list[dict]:
    return [
        event.payload for event in OutboxEvent.objects.filter(name=name).order_by("id")
    ]


def actions(appointment_id) -> list[str]:
    return list(
        History.objects.filter(appointment_id=appointment_id)
        .order_by("at", "id")
        .values_list("action", flat=True)
    )


def refused(code: str, call, error=Conflict):
    before = (
        Appointment.objects.count(),
        History.objects.count(),
        OutboxEvent.objects.count(),
    )
    with pytest.raises(error) as caught:
        call()
    assert caught.value.code == code
    assert (
        Appointment.objects.count(),
        History.objects.count(),
        OutboxEvent.objects.count(),
    ) == before
    return caught.value
