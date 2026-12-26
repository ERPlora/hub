"""Appointments with the real Sales app: «Charge» opens a check in the till through ``sale.order.open``
(the caller's session, Sales' rules) with a service line per service (SALE-F38), so a customer's voucher
can pay one (SALE-F27); the till charges it, and the sale's events come back to the agenda
(``sale.sale.created_from_appointment``, ``sale.sale.voided``) as the relay will hand them.
"""

import datetime as dt
import uuid

import pytest
from live.errors import Conflict, NotFound
from live.models import OutboxEvent
from live.operations import get

from django.utils import timezone

from apps.appointment import events
from apps.appointment.models.appointments import Appointment
from apps.sale.models.orders import Order
from apps.tax.models import TaxCategory

from .conftest import A, HUB_DB, MONDAY, ctx_for, make_customer, make_member, make_service, run, wall
from .write_checks import book_cut_and_colour

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]


@pytest.fixture
def booked(db):
    return book_cut_and_colour(colour_price=4500)


def relay(name: str):
    event = OutboxEvent.objects.filter(name=name).latest("id")
    return events.react(A, event.name, event.payload)


def test_charging_opens_a_check_with_a_service_line_per_service_and_the_sale_comes_back(booked):
    opened = run("appointment.appointment.charge", {"number": booked.number})
    order = Order.objects.get(pk=opened.order_id)
    assert (order.appointment_id, order.label) == (booked.id, f"Lucía Pérez · {booked.number}")
    lines = list(order.lines.order_by("position", "id"))
    services = {line.service_id for line in Appointment.objects.get(pk=booked.id).lines.all()}
    assert [(line.name, line.unit_price, line.tax_category_key, line.staff_id, line.is_service) for line in lines] == [
        ("Haircut", 2000, "service.generic", booked.staff_id, True),
        ("Colour", 4500, "service.generic", booked.staff_id, True),
    ]
    assert {line.service_id for line in lines} == services
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "appointment-test-0001", "order_id": str(order.id), "payments": [{"method": "card"}]},
    )
    assert sale.total == 6500
    assert relay("sale.sale.created_from_appointment").changed == 1
    charged = run("appointment.appointment.get", {"id": str(booked.id)})
    assert (charged.sale_id, charged.status) == (sale.id, "completed")
    run("sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong customer"})
    assert relay("sale.sale.voided").changed == 1
    assert Appointment.objects.get(pk=booked.id).sale_id is None


def test_a_voucher_of_the_customer_pays_a_service_of_the_check_opened_from_the_agenda(booked):
    haircut = Appointment.objects.get(pk=booked.id).lines.get(name="Haircut").service
    package = run(
        "service.package.create",
        {"name": "Five haircuts", "max_uses": 5, "items": [{"service_id": str(haircut.id)}]},
    )
    grant = run("service.grant.create", {"package_id": str(package.id), "customer_id": str(booked.customer_id)})
    order = Order.objects.get(pk=run("appointment.appointment.charge", {"id": str(booked.id)}).order_id)
    line = order.lines.get(service_id=haircut.id)
    run("sale.order.apply_voucher", {"order_id": str(order.id), "line_id": str(line.id), "grant_id": str(grant.id)})
    sale = run(
        "sale.sale.complete",
        {
            "idempotency_key": "appointment-test-0002",
            "order_id": str(order.id),
            "customer_id": str(booked.customer_id),
            "payments": [{"method": "card"}],
        },
    )
    assert sale.total == 4500
    assert relay("sale.sale.created_from_appointment").changed == 1
    assert Appointment.objects.get(pk=booked.id).status == "completed"


# ── The appointment's customer is the check's (F17): the sale is hers and counts on her card ─────────────────


def test_the_check_opened_from_the_agenda_is_the_customers_and_so_is_its_sale(booked):
    from apps.customer import events as customer_events
    from apps.customer.models import Customer
    from apps.customer.queries.orders import linked_customer_id
    from apps.sale.models.sales import Sale

    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    assert linked_customer_id(opened.order_id) == booked.customer_id
    # The till names no customer at the charge: the one on the check is the sale's.
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "appointment-test-0005", "order_id": str(opened.order_id), "payments": [{"method": "card"}]},
    )
    assert Sale.objects.get(pk=sale.id).customer_id == booked.customer_id
    completed = OutboxEvent.objects.filter(name="sale.sale.completed").latest("id")
    customer_events.react(A, completed.name, completed.payload)
    card = Customer.objects.get(pk=booked.customer_id)
    assert (card.total_purchases, card.total_spent) == (1, 6500)


def test_going_back_to_the_open_check_leaves_its_customer_as_the_till_left_it(booked):
    from apps.customer.queries.orders import linked_customer_id

    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    run("customer.order.link", {"order_id": str(opened.order_id), "customer_id": None})
    run("appointment.appointment.charge", {"id": str(booked.id)})
    assert linked_customer_id(opened.order_id) is None


@pytest.mark.parametrize("why", ["card deleted", "no right to put a customer on a check"])
def test_a_customer_who_cannot_go_on_the_check_leaves_it_without_one_and_it_still_opens(booked, why):
    from apps.customer.models import Customer, OrderLink

    ctx = {}
    if why == "card deleted":
        Customer.objects.filter(pk=booked.customer_id).update(deleted_at=timezone.now())
    else:
        admin = ctx_for("hub_admin").permissions
        ctx["permissions"] = {name for name in admin if name != "customer.manage"}
    opened = run("appointment.appointment.charge", {"id": str(booked.id)}, **ctx)
    assert Order.objects.get(pk=opened.order_id).lines.count() == 2
    assert not OrderLink.objects.exists()


def test_the_customer_goes_on_the_check_of_her_own_business_only(hub_a, hub_b, booked):
    from apps.customer.models import OrderLink
    from base.tenancy.context import use_hub

    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    assert list(OrderLink.objects.values_list("order_id", "customer_id")) == [(opened.order_id, booked.customer_id)]
    with use_hub(hub_b):
        assert not OrderLink.objects.exists()


def test_a_service_without_a_fixed_price_is_charged_at_the_price_booked(db):
    generic = TaxCategory.objects.get(key="service.generic")
    make_service("Highlights", price=6000, duration=90, tax=generic, pricing_type="from", min_price=5000, max_price=9000)
    make_customer("Marta Ruiz")
    make_member("Ana", "López")
    booked = run(
        "appointment.appointment.create",
        {"customer": "Marta Ruiz", "services": [{"service": "Highlights"}], "staff": "Ana", "start": wall(MONDAY, "10:00")},
    )
    order = Order.objects.get(pk=run("appointment.appointment.charge", {"id": str(booked.id)}).order_id)
    [line] = order.lines.all()
    assert (line.name, line.unit_price, line.is_service) == ("Highlights", 6000, True)


@pytest.fixture
def free_visit(db):
    make_service(
        "First visit", price=4000, tax=TaxCategory.objects.get(key="service.generic"), pricing_type="free"
    )
    make_service("Haircut", price=2000)
    make_customer("Marta Ruiz")
    make_member("Ana", "López")


WHO = {"customer": "Marta Ruiz", "staff": "Ana"}
VISIT = {"services": [{"service": "First visit"}]}


def _one(**when) -> None:
    run("appointment.appointment.create", {**WHO, **VISIT, "start": wall(MONDAY, "10:00"), **when})


def _several() -> None:
    run("appointment.appointment.bulk_create", {**WHO, **VISIT, "starts": [wall(MONDAY, "10:00")]})


def _series() -> None:
    run(
        "appointment.recurring.create",
        {
            **WHO, **VISIT, "frequency": "weekly", "day_of_week": 0, "start_date": MONDAY.isoformat(), "time": "10:00",
        },
    )


def _changed_to_it() -> None:
    _one(services=[{"service": "Haircut"}])
    run("appointment.appointment.update", {"number": Appointment.objects.get().number, **VISIT})


@pytest.mark.parametrize("book", [_one, _several, _series, _changed_to_it])
def test_every_way_of_booking_a_free_service_opens_its_check_at_nothing(free_visit, book):
    book()
    appointment = Appointment.objects.order_by("start").first()
    assert run("appointment.appointment.get", {"id": str(appointment.id)}).total == 0
    opened = run("appointment.appointment.charge", {"id": str(appointment.id)})
    [line] = Order.objects.get(pk=opened.order_id).lines.all()
    assert (line.name, line.unit_price) == ("First visit", 0)


def test_the_check_of_a_free_service_alone_is_closed_at_nothing(free_visit):
    _one()
    booked = Appointment.objects.get()
    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "appointment-test-0006", "order_id": str(opened.order_id), "payments": [{"method": "card"}]},
    )
    assert sale.total == 0
    assert relay("sale.sale.created_from_appointment").changed == 1
    assert Appointment.objects.get(pk=booked.id).status == "completed"


def test_the_check_charges_what_was_booked_the_professionals_own_price_and_an_old_price_included(db):
    from apps.service.models.catalog import Service

    from .conftest import assign

    generic = TaxCategory.objects.get(key="service.generic")
    cut = make_service("Haircut", price=2000, duration=30, tax=generic)
    colour = make_service("Colour", price=4500, duration=60, tax=generic)
    make_customer("Lucía Pérez")
    ana = make_member("Ana", "López")
    assign(cut, ana, price=3000)
    assign(colour, ana)
    booked = run(
        "appointment.appointment.create",
        {"customer": "Lucía Pérez", "services": [{"service": "Haircut"}, {"service": "Colour"}], "staff": "Ana", "start": wall(MONDAY, "10:00")},
    )
    # The catalog changes after booking: the check keeps what the appointment booked.
    Service.objects.filter(pk=colour.pk).update(price=5000)
    order = Order.objects.get(pk=run("appointment.appointment.charge", {"id": str(booked.id)}).order_id)
    assert [(line.name, line.unit_price) for line in order.lines.order_by("position", "id")] == [
        ("Haircut", 3000),
        ("Colour", 4500),
    ]


def test_an_employee_charges_her_own_appointment_without_the_open_price_right(booked, make_user):
    from apps.staff.models import Member

    user = make_user("ana", role="hub_employee")
    Member.objects.filter(pk=booked.staff_id).update(user=user.person)
    employee = ctx_for("hub_employee", actor=user)
    assert "sale.sell_open_price" not in employee.permissions
    charge = get("appointment.appointment.charge")
    opened = charge(employee, charge.input.model_validate({"id": str(booked.id)}))
    assert Order.objects.get(pk=opened.order_id).lines.count() == 2


def test_an_employee_does_not_charge_a_colleagues_appointment_she_cannot_see(booked, make_user):
    user = make_user("bea", role="hub_employee")
    make_member("Bea", "Ruiz", user=user.person)
    charge = get("appointment.appointment.charge")
    with pytest.raises(NotFound):
        charge(ctx_for("hub_employee", actor=user), charge.input.model_validate({"id": str(booked.id)}))
    assert Order.objects.count() == 0


# ── One check per appointment (F17): charging again goes back to it ───────────────────────────────


def test_charging_twice_goes_back_to_the_same_open_check(booked):
    first = run("appointment.appointment.charge", {"id": str(booked.id)})
    again = run("appointment.appointment.charge", {"number": booked.number})
    assert again.order_id == first.order_id
    assert Order.objects.filter(appointment_id=booked.id).count() == 1
    assert Order.objects.get(pk=first.order_id).lines.count() == 2
    assert run("appointment.appointment.get", {"id": str(booked.id)}).order_id == first.order_id


def test_a_voided_check_lets_the_appointment_open_a_new_one(booked):
    first = run("appointment.appointment.charge", {"id": str(booked.id)})
    run("sale.order.void", {"order_id": str(first.order_id)})
    assert relay("sale.order.voided").changed == 1
    assert run("appointment.appointment.get", {"id": str(booked.id)}).order_id is None
    second = run("appointment.appointment.charge", {"id": str(booked.id)})
    assert second.order_id != first.order_id
    assert Order.objects.filter(appointment_id=booked.id, status="open").count() == 1


def test_a_check_charged_before_the_agenda_hears_it_is_not_opened_again(booked):
    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    run(
        "sale.sale.complete",
        {"idempotency_key": "appointment-test-0003", "order_id": str(opened.order_id), "payments": [{"method": "card"}]},
    )
    with pytest.raises(Conflict) as refused:
        run("appointment.appointment.charge", {"id": str(booked.id)})
    assert refused.value.code == "appointment.already_charged"
    assert Order.objects.filter(appointment_id=booked.id).count() == 1


@pytest.mark.parametrize(
    ("name", "data"),
    [
        ("appointment.appointment.cancel", {}),
        ("appointment.appointment.mark_no_show", {}),
        ("appointment.appointment.delete", {}),
    ],
)
def test_an_appointment_with_an_open_check_is_not_cancelled_marked_no_show_nor_deleted(booked, name, data):
    run("appointment.appointment.charge", {"id": str(booked.id)})
    # Its time has passed: a no-show would be allowed but for the open check.
    an_hour_ago = timezone.now() - dt.timedelta(hours=2)
    Appointment.objects.filter(pk=booked.id).update(start=an_hour_ago, end=an_hour_ago + dt.timedelta(minutes=90))
    with pytest.raises(Conflict) as refused:
        run(name, {"id": str(booked.id), **data})
    assert refused.value.code == "appointment.check_open"
    assert Appointment.objects.get(pk=booked.id).status == "confirmed"


def services(*names: str) -> dict:
    return {"services": [{"service": name} for name in names]}


#: Every door that changes what the open check charges: the panel's, the assistant's and the API's (both are the same
#: two operations), each with the services or the professional.
CHANGES_THE_CHECK = [
    ("appointment.appointment.update", services("Haircut", "Colour", "Perm")),
    ("appointment.appointment.update", services("Haircut")),
    ("appointment.appointment.update", {"staff": "Bea"}),
    ("appointment.appointment.update", {"staff": "Bea", "notes": "Wants Bea"}),
    ("appointment.appointment.reschedule", services("Perm")),
    ("appointment.appointment.reschedule", {"staff": "Bea", "start": wall(MONDAY, "12:00")}),
]


@pytest.mark.parametrize(("name", "data"), CHANGES_THE_CHECK)
def test_with_its_check_open_the_services_and_the_professional_do_not_change(booked, name, data):
    make_service("Perm", price=15000, duration=60)
    make_member("Bea", "Ruiz")
    run("appointment.appointment.charge", {"id": str(booked.id)})
    before = run("appointment.appointment.get", {"id": str(booked.id)})
    with pytest.raises(Conflict) as refused:
        run(name, {"id": str(booked.id), **data})
    assert refused.value.code == "appointment.check_open"
    assert run("appointment.appointment.get", {"id": str(booked.id)}) == before


def test_with_its_check_open_the_time_the_length_and_the_notes_still_change(booked):
    run("appointment.appointment.charge", {"id": str(booked.id)})
    # The panel sends only what changed; the assistant may repeat the services and the professional it already has.
    run(
        "appointment.appointment.update",
        {
            "id": str(booked.id),
            "start": wall(MONDAY, "12:00"),
            "duration_minutes": 120,
            "notes": "Comes later",
            "staff": "Ana",
            **services("Haircut", "Colour"),
        },
    )
    after = run("appointment.appointment.get", {"id": str(booked.id)})
    assert (f"{after.start:%H:%M}", after.duration_minutes, after.notes, after.total) == ("12:00", 120, "Comes later", 6500)


def test_once_its_check_is_voided_the_services_change_again(booked):
    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    run("sale.order.void", {"order_id": str(opened.order_id)})
    relay("sale.order.voided")
    changed = run("appointment.appointment.update", {"id": str(booked.id), **services("Haircut")})
    assert changed.total == 2000


def test_a_series_edited_from_a_date_on_leaves_the_appointment_with_an_open_check_as_it_was(booked):
    make_member("Bea", "Ruiz")
    series = run(
        "appointment.recurring.create",
        {
            "customer": "Lucía Pérez",
            "staff": "Ana",
            "frequency": "weekly",
            "start_date": MONDAY.isoformat(),
            "time": "16:00",
            "max_occurrences": 3,
            **services("Haircut"),
        },
    )
    first, *rest = Appointment.objects.filter(recurring__isnull=False).order_by("start")
    run("appointment.appointment.charge", {"id": str(first.id)})
    edited = run(
        "appointment.recurring.update",
        {"id": str(series.recurring.id), "from_date": MONDAY.isoformat(), "staff": "Bea", **services("Colour")},
    )
    assert (edited.locked, edited.charged, edited.open_check, edited.moved) == (1, 0, 1, len(rest))
    kept = run("appointment.appointment.get", {"id": str(first.id)})
    assert (kept.staff_name, kept.service_names) == ("Ana López", "Haircut")


def test_a_voided_sale_frees_the_appointment_for_a_new_check(booked):
    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "appointment-test-0004", "order_id": str(opened.order_id), "payments": [{"method": "card"}]},
    )
    relay("sale.sale.created_from_appointment")
    run("sale.sale.void", {"sale_id": str(sale.id), "reason": "Wrong customer"})
    relay("sale.sale.voided")
    after = run("appointment.appointment.get", {"id": str(booked.id)})
    assert (after.sale_id, after.order_id) == (None, None)


def charged_with(appointment_id, sale_id):
    """The platform tells Appointments of a sale of an appointment."""
    from live.context import system_context

    mark = get("appointment.appointment.mark_charged")
    return mark(system_context(A), mark.input.model_validate({"appointment_id": str(appointment_id), "sale_id": str(sale_id)}))


def test_one_more_sale_of_a_charged_appointment_keeps_the_one_that_charged_it(booked):
    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "appointment-test-0007", "order_id": str(opened.order_id), "payments": [{"method": "card"}]},
    )
    assert charged_with(booked.id, sale.id).changed == 1
    assert charged_with(booked.id, sale.id).changed == 0
    assert charged_with(booked.id, uuid.uuid7()).changed == 0
    assert Appointment.objects.get(pk=booked.id).sale_id == sale.id


def test_a_sale_never_marks_a_cancelled_appointment(booked):
    run("appointment.appointment.cancel", {"id": str(booked.id)})
    with pytest.raises(Conflict) as gone:
        charged_with(booked.id, uuid.uuid7())
    assert gone.value.code == "appointment.cannot_charge"


def test_with_sales_off_the_sale_told_late_still_charges_the_appointment(booked, monkeypatch):
    from live.operations import registry

    for name in [name for name in registry if name.startswith("sale.")]:
        monkeypatch.delitem(registry, name)
    sale = uuid.uuid7()
    assert charged_with(booked.id, sale).changed == 1
    assert Appointment.objects.get(pk=booked.id).sale_id == sale


# ── A service archived after booking (F26): its appointment is charged as it was booked ──────────────────────


def test_a_booked_appointment_is_charged_after_its_service_is_archived(booked):
    haircut = Appointment.objects.get(pk=booked.id).lines.get(name="Haircut").service
    run("service.service.update", {"id": str(haircut.id), "price": 9900})
    run("service.service.archive", {"id": str(haircut.id)})
    opened = run("appointment.appointment.charge", {"id": str(booked.id)})
    lines = Order.objects.get(pk=opened.order_id).lines.order_by("position", "id")
    assert [(line.name, line.unit_price) for line in lines] == [("Haircut", 2000), ("Colour", 4500)]
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "appointment-test-0006", "order_id": str(opened.order_id), "payments": [{"method": "card"}]},
    )
    assert sale.total == 6500
