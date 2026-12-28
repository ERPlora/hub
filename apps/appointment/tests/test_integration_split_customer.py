"""Splitting the check of an appointment keeps what goes to the new check its customer's (APPOINTMENT-F17, SALE-F23):
her card adds up both sales, the receipt says her name and a voucher of hers pays it. Any other check splits as before:
the new one is somebody else's."""

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from live.models import OutboxEvent

from apps.customer import events as customer_events
from apps.customer.models import Customer
from apps.customer.queries.orders import linked_customer_id
from apps.sale.models.orders import Order
from apps.sale.queries.receipt_paper import receipt_paper
from apps.sale.tests.test_integration_invoice import ISSUER
from apps.table.tests.conftest import make_table
from base.tenancy.context import current_alias

from .conftest import A, HUB_DB, MONDAY, ctx_for, make_customer, run, wall
from .till_checks import open_check, pay

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]


@pytest.fixture
def check(visit):
    """The open check of ``visit`` (Haircut 20,00 and Colour 150,00), its customer's."""
    return open_check(visit)


def line_ids(order_id, *names) -> list[str]:
    left = Order.objects.get(pk=order_id).lines.live().unpaid()
    return [str(line.id) for line in left.filter(name__in=names)]


def split(order_id, *names, permissions: set[str] | None = None):
    """The new check the lines ``names`` go to (a blank one without them)."""
    data = {"order_id": str(order_id), "line_ids": line_ids(order_id, *names), "label": "Apart"}
    return run("sale.order.split", data, permissions=permissions).new_order.id


def join(source, target) -> None:
    run("sale.order.merge", {"from_order_id": str(source), "to_order_id": str(target)})


def walk_in(*names: str):
    lines = [{"service": name} for name in names]
    return run("sale.order.open", {"label": "Walk-in", "service_lines": lines}).id


def put_on(order_id, customer) -> None:
    run("customer.order.link", {"order_id": str(order_id), "customer_id": str(customer.id)})


def card_of(customer_id) -> tuple[int, int]:
    """Her purchases and what she spent, once Customers hears of every sale so far."""
    for event in OutboxEvent.objects.filter(name="sale.sale.completed").order_by("id"):
        customer_events.react(A, event.name, event.payload)
    card = Customer.objects.get(pk=customer_id)
    return card.total_purchases, card.total_spent


# --- The check of an appointment ---


@pytest.mark.parametrize("permissions", [None, {"sale.add_sale"}])
def test_what_goes_to_the_new_check_is_still_its_customers(visit, check, permissions):
    """Whoever may split the check may, though they could not assign a customer."""
    apart = split(check, "Colour", permissions=permissions)
    assert (linked_customer_id(check), linked_customer_id(apart)) == (visit.customer_id, visit.customer_id)


def test_both_halves_count_on_her_card(visit, check):
    apart = split(check, "Colour")
    pay(apart)
    pay(check)
    assert card_of(visit.customer_id) == (2, 17000)


def test_the_receipt_of_the_new_check_says_her_name(visit, check):
    run("invoice.issuer.update", ISSUER)
    sale = pay(split(check, "Colour"))
    _, document, _ = receipt_paper(ctx_for(), run("sale.sale.get", {"sale_id": str(sale.id)}), duplicate=False)
    assert document["customer_name"] == visit.customer_name


def test_a_voucher_of_hers_pays_the_new_check(visit, check):
    apart = split(check, "Colour")
    line = Order.objects.get(pk=apart).lines.get()
    package = run(
        "service.package.create", {"name": "Five colours", "max_uses": 5, "items": [{"service_id": str(line.service_id)}]}
    )
    grant = run("service.grant.create", {"package_id": str(package.id), "customer_id": str(visit.customer_id)})
    run("sale.order.apply_voucher", {"order_id": str(apart), "line_id": str(line.id), "grant_id": str(grant.id)})
    sale = pay(apart)
    assert (sale.total, sale.customer_id) == (0, visit.customer_id)
    [left] = run("service.grant.list", {"package_id": str(package.id)}).rows
    assert left.remaining == 4


def test_a_part_split_twice_is_hers_every_time(visit, check):
    apart = split(check, "Haircut", "Colour")
    assert linked_customer_id(split(apart, "Colour")) == visit.customer_id


def test_the_new_check_is_of_whoever_the_till_put_on_the_check(visit, check):
    marta = make_customer("Marta Ruiz")
    put_on(check, marta)
    assert linked_customer_id(split(check, "Colour")) == marta.id


def test_a_check_left_without_customer_splits_without_one(visit, check):
    run("customer.order.link", {"order_id": str(check)})
    assert linked_customer_id(split(check, "Colour")) is None


def test_a_card_deleted_since_is_nobodys_customer_and_the_check_splits(visit, check):
    Customer.objects.filter(pk=visit.customer_id).update(deleted_at=timezone.now())
    assert linked_customer_id(split(check, "Colour")) is None


def test_her_card_is_locked_before_the_check_as_a_charge_does(visit, check):
    """The other way round, a split and a charge of the same check would each wait for the other."""
    with CaptureQueriesContext(connections[current_alias()]) as queries:
        split(check, "Colour")
    locks = [query["sql"] for query in queries.captured_queries if "FOR UPDATE" in query["sql"]]
    assert ['"customer_customer"' in locks[0], '"sale_order"' in locks[1]] == [True, True], locks


# --- What is not of one appointment ---


def test_a_blank_check_has_nothing_of_hers(visit, check):
    assert linked_customer_id(split(check)) is None


def test_a_check_with_a_customer_and_no_appointment_splits_for_somebody_else(visit):
    order_id = walk_in("Haircut", "Colour")
    put_on(order_id, make_customer("Marta Ruiz"))
    assert linked_customer_id(split(order_id, "Colour")) is None


def test_what_an_appointment_brought_to_the_check_of_another_customer_is_not_that_customers(visit, check):
    stays = walk_in("Haircut")
    put_on(stays, make_customer("Marta Ruiz"))
    join(check, stays)
    assert linked_customer_id(split(stays, "Colour")) is None


def test_the_checks_of_two_customers_joined_never_cross_them(visit, check):
    make_customer("Marta Ruiz")
    other = run(
        "appointment.appointment.create",
        {
            "customer": "Marta Ruiz",
            "services": [{"service": "Haircut"}],
            "staff": "Ana",
            "start": wall(MONDAY, "12:00"),
        },
    )
    stays = open_check(other)
    join(check, stays)
    assert linked_customer_id(split(stays, "Colour")) is None


def test_a_check_of_a_table_splits_for_another_diner(visit):
    table = make_table("1")
    session = run("table.session.open", {"table_id": str(table.id)})
    for service in ("Haircut", "Colour"):
        run("sale.order.add_service_line", {"order_id": str(session.order_id), "service": service})
    put_on(session.order_id, make_customer("Marta Ruiz"))
    data = {"id": str(session.id), "line_ids": line_ids(session.order_id, "Colour")}
    assert linked_customer_id(run("table.session.split", data).new_session.order_id) is None
