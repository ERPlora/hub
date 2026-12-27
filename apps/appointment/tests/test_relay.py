"""The agenda hears the other apps through the worker's outbox relay, end to end (APPOINTMENT-F17, F23, F24,
F25): the real Sales, Customers and Staff operations write their events, one tick of the worker's real loop
hands them to Citas (``base.relay``), and the appointment is charged, moved to the kept card, emptied or
unassigned — once, a second tick changing nothing.

The worker's real loop serves each business in its own database and releases its connections once it has served it:
what these tests write is committed.
"""

import pytest
from live.models import OutboxEvent

from apps.appointment.models.appointments import Appointment
from apps.appointment.models.series import Recurring
from apps.sale.models.orders import Order
from apps.tax.models import TaxCategory
from base.models.relay import EventDelivery

from .conftest import (
    HUB_DB_COMMITTED,
    MONDAY,
    as_ctx,
    ctx_for,
    make_customer,
    make_member,
    make_service,
    run,
    wall,
)

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("anytime", "factory_data")]


def delivered_to_appointment(name: str) -> tuple[str, int]:
    """``(status, attempts)`` of the delivery of the newest ``name`` event to Citas."""
    event = OutboxEvent.objects.filter(name=name).latest("id")
    delivery = EventDelivery.objects.get(event_id=event.id, app_label="appointment")
    return delivery.status, delivery.attempts


def book(customer: str = "Lucía Pérez", staff: str = "Ana", start: str = "10:00"):
    return run(
        "appointment.appointment.create",
        {"customer": customer, "services": [{"service": "Haircut"}], "staff": staff, "start": wall(MONDAY, start)},
    )


def test_a_check_charged_at_the_till_marks_the_appointment_and_a_void_frees_it(worker_loop):
    # APPOINTMENT-F17: «Charge» opens the check; the till charges it; the relay brings the sale back.
    make_service("Haircut", price=2000, duration=30, tax=TaxCategory.objects.get(key="service.generic"))
    make_customer("Lucía Pérez")
    make_member("Ana", "López")
    booked = book()
    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "appointment-relay-0001", "order_id": str(opened.order_id), "payments": [{"method": "card"}]},
    )
    assert Appointment.objects.get(pk=booked.id).sale_id is None
    worker_loop()
    assert delivered_to_appointment("sale.sale.created_from_appointment") == ("delivered", 1)
    charged = run("appointment.appointment.get", {"id": str(booked.id)})
    assert (charged.sale_id, charged.status) == (sale.id, "completed")
    worker_loop()
    assert OutboxEvent.objects.filter(name="appointment.appointment.charged").count() == 1

    run("sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong customer"})
    worker_loop()
    assert delivered_to_appointment("sale.sale.voided") == ("delivered", 1)
    assert Appointment.objects.get(pk=booked.id).sale_id is None


def test_the_history_names_whoever_charged_it_and_voided_its_sale_at_the_till(worker_loop, make_user):
    # APPOINTMENT-F10, F17: a person of the team did it at the till, never the platform.
    make_service("Haircut", price=2000, duration=30, tax=TaxCategory.objects.get(key="service.generic"))
    make_customer("Lucía Pérez")
    make_member("Ana", "López")
    bea = make_user("bea-account")
    bea.first_name, bea.last_name = "Bea", "Ruiz"
    bea.save(update_fields=["first_name", "last_name"])
    as_bea = ctx_for("hub_admin", actor=bea)
    booked = book()
    opened = as_ctx(as_bea, "appointment.appointment.charge", {"id": str(booked.id)})
    sale = as_ctx(
        as_bea,
        "sale.sale.complete",
        {"idempotency_key": "appointment-relay-0002", "order_id": str(opened.order_id), "payments": [{"method": "card"}]},
    )
    worker_loop()
    as_ctx(as_bea, "sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong customer"})
    worker_loop()

    page = run("appointment.appointment.history", {"id": str(booked.id)})

    assert [(line.action, line.actor, line.by_platform) for line in page.rows] == [
        ("created", "tester", False),
        ("charged", "Bea Ruiz", False),
        ("completed", "Bea Ruiz", False),
        ("uncharged", "Bea Ruiz", False),
    ]


def test_a_check_voided_at_the_till_lets_charge_open_a_new_one(worker_loop):
    # APPOINTMENT-F17: the check voided before it was charged lets go of the appointment.
    make_service("Haircut", price=2000, duration=30, tax=TaxCategory.objects.get(key="service.generic"))
    make_customer("Lucía Pérez")
    make_member("Ana", "López")
    booked = book()
    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    run("sale.order.void", {"order_id": str(opened.order_id)})
    worker_loop()
    assert delivered_to_appointment("sale.order.voided") == ("delivered", 1)
    assert Appointment.objects.get(pk=booked.id).order_id is None
    again = run("appointment.appointment.charge", {"id": str(booked.id)})
    assert again.order_id != opened.order_id
    assert Order.objects.filter(appointment_id=booked.id).count() == 2


def test_merging_two_cards_moves_her_appointments_and_series_to_the_one_kept(worker_loop):
    # APPOINTMENT-F23.
    make_service("Haircut", duration=30)
    make_member("Ana", "López")
    keep = run("customer.customer.create", {"name": "Lucía Pérez", "phone": "600111222"})
    twin = run("customer.customer.create", {"name": "Lucia P.", "phone": "600999888"})
    booked = book("600999888")
    series = run(
        "appointment.recurring.create",
        {
            "customer": "600999888",
            "services": [{"service": "Haircut"}],
            "staff": "Ana",
            "frequency": "weekly",
            "start_date": MONDAY,
            "time": "16:00",
            "max_occurrences": 1,
        },
    )
    run("customer.customer.merge", {"id": str(keep.id), "absorbed_id": str(twin.id)})
    worker_loop()
    assert delivered_to_appointment("customer.customer.merged") == ("delivered", 1)
    assert Appointment.objects.get(pk=booked.id).customer_id == keep.id
    assert Recurring.objects.get(pk=series.recurring.id).customer_id == keep.id
    # The name kept in the appointment is the one it was booked with.
    assert Appointment.objects.get(pk=booked.id).customer_name == "Lucia P."


def test_erasing_a_card_empties_her_appointments_but_keeps_them(worker_loop):
    # APPOINTMENT-F24.
    make_service("Haircut", duration=30)
    make_member("Ana", "López")
    card = run("customer.customer.create", {"name": "Lucía Pérez", "phone": "600111222", "email": "lucia@example.com"})
    booked = book("600111222")
    run("customer.customer.erase", {"id": str(card.id)})
    worker_loop()
    assert delivered_to_appointment("customer.customer.erased") == ("delivered", 1)
    item = run("appointment.appointment.get", {"id": str(booked.id)})
    assert (item.customer_name, item.customer_phone, item.customer_email) == ("", "", "")
    assert (item.number, item.status, item.staff_id) == (booked.number, booked.status, booked.staff_id)


def test_a_professional_who_leaves_has_her_upcoming_appointments_unassigned_and_her_series_paused(worker_loop):
    # APPOINTMENT-F25.
    make_service("Haircut", duration=30)
    make_customer("Lucía Pérez")
    ana = run("staff.member.create", {"first_name": "Ana", "last_name": "López"})
    booked = book(staff="Ana López")
    series = run(
        "appointment.recurring.create",
        {
            "customer": "Lucía Pérez",
            "services": [{"service": "Haircut"}],
            "staff": "Ana López",
            "frequency": "weekly",
            "start_date": MONDAY,
            "time": "16:00",
            "max_occurrences": 1,
        },
    )
    run("staff.member.terminate", {"id": str(ana.id)})
    worker_loop()
    assert delivered_to_appointment("staff.member.terminated") == ("delivered", 1)
    # Unassigned, it names no professional: the agenda's list and its download say «Unassigned», not who left.
    item = run("appointment.appointment.get", {"id": str(booked.id)})
    assert (item.staff_id, item.staff_name) == (None, "")
    paused = run("appointment.recurring.get", {"id": str(series.recurring.id)})
    assert (paused.staff_id, paused.staff_name) == (None, "")
    assert Recurring.objects.get(pk=series.recurring.id).is_active is False
