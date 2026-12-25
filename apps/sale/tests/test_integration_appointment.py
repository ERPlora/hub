"""Sale and Appointments together, no mocks (SALE-F26, F38; APPOINTMENT-F17): a check opened from the
agenda is charged at the price the appointment was booked at — the professional's own price included —
and never twice.

``booked_price`` freezes a service line at what the appointment booked. Sales checks it by name against
Appointments (``appointment.appointment.get``, with the seller's session): the appointment exists, is not
cancelled nor a no-show nor charged, is the check's customer's, and booked that service at that price (a
lower one only with the open-price right). Without Appointments it is an open price: only with
``sale.sell_open_price``.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.context import system_context
from live.errors import Conflict, PermissionDenied
from live.operations import registry

from apps.appointment.tests.conftest import TESTER
from apps.sale.models.orders import Order
from apps.sale.tests.conftest import HUB_DB, A, ctx_for, run
from base.models.approvals import Approval

pytestmark = HUB_DB

EMPLOYEE = "hub_employee"


def as_platform(name: str, data: dict):
    return run(name, data, system_context(A))


@pytest.fixture(autouse=True)
def anytime(db):
    """No rule of hours at all: the business never refuses an appointment on hours."""
    from apps.schedule.models import ScheduleSettings, WeekDay

    WeekDay.objects.all().delete()
    ScheduleSettings.objects.all().delete()


@pytest.fixture
def salon(db, customer):
    """A 20 € haircut that Ana does at her own 90 €, and Lucía's card."""
    haircut = as_platform(
        "service.service.create",
        {"name": "Haircut", "price": 2000, "tax_category_key": "service.generic"},
    )
    ana = as_platform("staff.member.create", {"first_name": "Ana", "last_name": "López"})
    as_platform(
        "service.assignment.assign",
        {"service_id": str(haircut.id), "member_id": str(ana.id), "custom_price": 9000},
    )
    lucia = customer("Lucía Pérez")
    return haircut, ana, lucia


def book(salon, days: int = 7):
    haircut, ana, lucia = salon
    start = timezone.localtime() + dt.timedelta(days=days)
    return as_platform(
        "appointment.appointment.create",
        {
            "customer_id": str(lucia.id),
            "services": [{"service_id": str(haircut.id)}],
            "staff_id": str(ana.id),
            "start": start.replace(hour=10, minute=0, second=0, microsecond=0, tzinfo=None).isoformat(),
        },
    )


def open_check(appointment, haircut, ctx=None, **line):
    return run(
        "sale.order.open",
        {
            "appointment_id": str(appointment.id) if appointment else None,
            "service_lines": [{"service_id": str(haircut.id), **line}],
        },
        ctx,
    )


def test_charging_from_the_agenda_charges_the_professionals_own_price(salon):
    haircut, _ana, _lucia = salon
    appointment = book(salon)
    assert appointment.services[0].price == 9000
    opened = run("appointment.appointment.charge", {"id": str(appointment.id)})
    order = Order.objects.get(pk=opened.order_id)
    [line] = order.lines.all()
    assert (line.service_id, line.unit_price) == (haircut.id, 9000)
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "apt-own-0001", "order_id": str(order.id), "payments": [{"method": "card"}]},
    )
    assert sale.total == 9000


def test_the_booked_price_stays_whatever_the_catalog_says_today(salon):
    haircut, ana, _lucia = salon
    appointment = book(salon)
    # After the booking, Ana's own price goes up: the appointment keeps what it booked.
    as_platform(
        "service.assignment.assign",
        {"service_id": str(haircut.id), "member_id": str(ana.id), "custom_price": 9500},
    )
    order = open_check(
        appointment, haircut, ctx_for("hub_manager"), staff_id=str(ana.id), booked_price=9000
    )
    assert order.lines[0].unit_price == 9000


def test_an_appointment_the_seller_cannot_see_has_no_booked_price_for_her(salon):
    # An employee sees her own appointments only (APPOINTMENT «view own»): another's is not hers to charge. She is a
    # person of the team: what is not one (an automation) reads all its permission opens.
    haircut, _ana, _lucia = salon
    appointment = book(salon)
    refusal = mismatch(appointment, haircut, ctx_for(EMPLOYEE, actor=TESTER), booked_price=9000)
    # Said as it is: she cannot see it (not «cancelled, another customer's…», which she cannot know).
    assert refusal.message == (
        "You cannot see that appointment: it is another professional's or it no longer exists. Charge it "
        "from the appointment's own professional or at the catalog price."
    )


def mismatch(appointment, haircut, ctx=None, **line):
    with pytest.raises(Conflict) as refusal:
        open_check(appointment, haircut, ctx, **line)
    assert refusal.value.code == "sale.booked_price_mismatch"
    return refusal.value


def test_a_booked_price_above_what_was_booked_is_refused(salon):
    haircut, _ana, _lucia = salon
    appointment = book(salon)
    refusal = mismatch(appointment, haircut, booked_price=9001)
    assert refusal.fields == {"booked_price": refusal.message}
    assert not Order.objects.exists()


def test_a_lower_booked_price_needs_the_open_price_right(salon):
    haircut, _ana, _lucia = salon
    appointment = book(salon)
    mismatch(appointment, haircut, ctx_for(EMPLOYEE), booked_price=5000)
    order = open_check(appointment, haircut, ctx_for("hub_manager"), booked_price=5000)
    assert order.lines[0].unit_price == 5000


def test_a_booked_price_of_a_service_the_appointment_did_not_book_is_refused(salon):
    _haircut, _ana, _lucia = salon
    appointment = book(salon)
    shave = as_platform(
        "service.service.create",
        {"name": "Shave", "price": 9000, "tax_category_key": "service.generic"},
    )
    mismatch(appointment, shave, booked_price=9000)


def test_a_cancelled_or_unknown_appointment_has_no_booked_price(salon):
    haircut, _ana, _lucia = salon
    appointment = book(salon)
    as_platform("appointment.appointment.cancel", {"id": str(appointment.id)})
    mismatch(appointment, haircut, booked_price=9000)
    from uuid import uuid7

    class Nowhere:
        id = uuid7()

    mismatch(Nowhere, haircut, booked_price=9000)


def test_the_booked_price_of_another_customers_appointment_is_refused(salon, customer):
    haircut, _ana, _lucia = salon
    appointment = book(salon)
    other = customer("Marta Ruiz")
    with pytest.raises(Conflict) as refusal:
        run(
            "sale.sale.complete",
            {
                "idempotency_key": "apt-other-0001",
                "appointment_id": str(appointment.id),
                "customer_id": str(other.id),
                "service_lines": [{"service_id": str(haircut.id), "booked_price": 9000}],
                "payments": [{"method": "card"}],
            },
        )
    assert refusal.value.code == "sale.booked_price_mismatch"


def test_without_an_appointment_a_booked_price_is_an_open_price(salon):
    haircut, _ana, _lucia = salon
    with pytest.raises(PermissionDenied):
        open_check(None, haircut, ctx_for(EMPLOYEE), booked_price=1500)
    assert open_check(None, haircut, ctx_for("hub_manager"), booked_price=1500).lines[0].unit_price == 1500


def test_without_appointments_in_the_business_a_booked_price_is_an_open_price(salon, monkeypatch):
    haircut, _ana, _lucia = salon
    appointment = book(salon)
    for name in [name for name in registry if name.startswith("appointment.")]:
        monkeypatch.delitem(registry, name)
    with pytest.raises(PermissionDenied):
        open_check(appointment, haircut, ctx_for(EMPLOYEE), booked_price=9000)
    order = open_check(appointment, haircut, ctx_for("hub_manager"), booked_price=9000)
    assert order.lines[0].unit_price == 9000


# ── «Me» charging an appointment (SALE-F16): its services stay with its professional ─────────────


def test_charging_an_appointment_on_me_leaves_its_services_with_its_professional(salon, make_user):
    # flow: SALE-F16 (atribuir a quien tiene la sesión con «Atiende yo»)
    haircut, ana, _lucia = salon
    appointment = book(salon)
    opened = run("appointment.appointment.charge", {"id": str(appointment.id)})
    # The receptionist charges it with the chip on «Me»; a comb sold at the till goes with the check.
    user = make_user("bea", role="hub_manager")
    bea = as_platform("staff.member.create", {"first_name": "Bea", "last_name": "Ruiz", "user_id": str(user.person.pk)})
    as_platform("inventory.product.create", {"name": "Comb", "sku": "CMB", "price": 605, "tax_category_key": "product.generic"})
    receptionist = ctx_for("hub_manager", actor=user)
    run("sale.order.add_line", {"order_id": str(opened.order_id), "product": "CMB"}, receptionist)
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "apt-me-0001", "order_id": str(opened.order_id), "payments": [{"method": "card"}]},
        receptionist,
    )
    assert [(line.service_id, line.staff_id) for line in sale.lines] == [(haircut.id, ana.id), (None, None)]
    assert sale.staff_id == bea.id
    assert {row.staff_id: row.total_revenue for row in run("sale.sale.by_staff", {}).rows} == {ana.id: 9000, bea.id: 605}


def test_a_managers_open_price_through_a_booked_price_is_on_the_record_and_the_booked_one_is_not(salon, make_user):
    """Who may sell at an open price does it here too, never through ``sale.order.add_open_line``: the owner still
    finds it in Approvals (BASE-F85). The very price booked is no open price."""
    haircut, _ana, _lucia = salon
    mario = ctx_for("hub_manager", actor=make_user("mario", role="hub_manager"))
    open_check(book(salon), haircut, mario, booked_price=9000)
    open_check(None, haircut, mario, booked_price=1500)
    open_check(book(salon, days=8), haircut, mario, booked_price=5000)

    rows = Approval.objects.order_by("created_at", "id").values_list("operation", "way", "requested_by", "figures")
    assert list(rows) == [
        ("sale.order.add_open_line", "role", "mario", {"unit_price": 1500}),
        ("sale.order.add_open_line", "role", "mario", {"unit_price": 5000}),
    ]


# ── A service archived after booking (APPOINTMENT-F26, SALE-F26) ────────────────────────────────


def not_offered(call):
    with pytest.raises(Conflict) as refusal:
        call()
    assert refusal.value.code == "sale.service_not_available"
    assert not Order.objects.exists()


def test_an_archived_service_is_charged_to_the_appointment_that_booked_it(salon):
    haircut, _ana, _lucia = salon
    appointment = book(salon)
    as_platform("service.service.archive", {"id": str(haircut.id)})
    [line] = open_check(appointment, haircut, booked_price=9000).lines
    assert (line.name, line.unit_price) == ("Haircut", 9000)


def test_an_archived_service_no_appointment_booked_is_still_not_sold(salon):
    haircut, _ana, _lucia = salon
    appointment = book(salon)
    shave = as_platform(
        "service.service.create",
        {"name": "Shave", "price": 9000, "tax_category_key": "service.generic"},
    )
    for service in (haircut, shave):
        as_platform("service.service.archive", {"id": str(service.id)})
    manager = ctx_for("hub_manager")
    # At the till, with the catalog's price; with a booked price and no appointment; one the appointment did not book;
    # and the booked one asked for at the catalog's price, which is a new sale of it.
    not_offered(lambda: open_check(None, haircut, manager))
    not_offered(lambda: open_check(None, haircut, manager, booked_price=9000))
    not_offered(lambda: open_check(appointment, shave, manager, booked_price=9000))
    not_offered(lambda: open_check(appointment, haircut, manager))
