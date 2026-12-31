"""Accepting a delivery order (ONLINE_ORDER-F15): the check of a pickup order, with the delivery charge.

Its dishes go in at Sales' prices followed by the «Delivery» line: the charge the customer saw, at the delivery tax
category, with where it goes and the customer's phone in its note for whoever delivers it. The round goes to the
kitchen, which cooks the dishes and not the charge, a service. Whoever accepts needs no permission to sell at an open price: the charge is the zone's, so neither is it an
open-price sale of theirs on the record of approvals. Without an address there is nowhere to take it, and nothing is
written. What it shares with a pickup order is in ``test_ahead_accept.py``.
"""

import datetime as dt

import pytest
from django.utils import translation
from live.context import system_context
from live.errors import Conflict

from apps.customer.models import OrderLink
from apps.flow.tests.test_api import post
from apps.kitchen.models.settings import KitchenSettings
from apps.online_order.models import Order
from apps.printing.models import PrintJob
from apps.sale.models.orders import Order as Check
from apps.sale.models.sales import SaleLine
from base.models import Hub
from base.models.approvals import Approval
from base.tests.qr_card_source import till

from .conftest import (
    ADDRESS,
    HUB_DB,
    A,
    ctx_for,
    deliver,
    dish,
    employee,
    events,
    linked_customer,
    make_delivery_zone,
    run,
    week,
)

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b", "delivery_on")]

WHERE = f"{ADDRESS} · 28001"


@pytest.fixture
def open_all_day(noon):
    week(open_all_day=True)


@pytest.fixture
def kitchen_receives():
    """The kitchen receives the rounds sent at the pinned clock: its migration starts it at the real time."""
    KitchenSettings.objects.update(receiving_since=dt.datetime(2000, 1, 1, tzinfo=dt.UTC))


def accept(order_id, ctx=None):
    return run("online_order.order.accept", {"id": str(order_id)}, ctx or employee())


def check_lines(check: Check) -> list[tuple]:
    rows = check.lines.order_by("position")
    return [(line.name, int(line.quantity), line.notes, line.unit_price, line.tax_category_key) for line in rows]


def deleted_card() -> None:
    run("customer.customer.delete", {"id": str(Order.objects.get().customer_id)}, ctx_for("hub_owner"))


def test_its_dishes_and_then_the_delivery_line_go_in_and_only_the_dishes_are_cooked(
    open_all_day, kitchen_receives, dishes, centre
):
    assert "sale.sell_open_price" not in employee().permissions
    accept(deliver(dish(dishes["croquettes"], 2, notes="No salt")).id)
    assert check_lines(Check.objects.get()) == [
        ("Croquettes", 2, "No salt", 750, "restaurant.food"),
        ("Delivery", 1, f"{WHERE} · +34 600 111 222", 250, "restaurant.delivery"),
    ]
    [fired] = events("sale.order.fired")
    assert [(item["product_name"], item["is_service"]) for item in fired["items"]] == [
        ("Croquettes", False),
        ("Delivery", True),
    ]
    [ticket] = run("kitchen.ticket.board", {}).cooking
    assert [(item.name, int(item.quantity)) for item in ticket.items] == [("Croquettes", 2)]


def test_charged_its_sale_keeps_the_delivery_line_with_where_it_goes(open_all_day, dishes, centre):
    accept(deliver(dish(dishes["croquettes"], 2)).id)
    payment = {"idempotency_key": "delivery-charged", "order_id": str(Check.objects.get().id), "payments": [{"method": "card"}]}
    sale = run("sale.sale.complete", payment)
    rows = SaleLine.objects.filter(sale_id=sale.id).order_by("position")
    assert [(line.name, line.notes, line.line_total, line.is_service) for line in rows] == [
        ("Croquettes", "", 1500, False),
        ("Delivery", f"{WHERE} · +34 600 111 222", 250, True),
    ]


def test_the_printed_bill_tells_whoever_delivers_it_where_to_go_and_whom_to_call(open_all_day, dishes, centre):
    till(ctx=ctx_for("hub_owner"))
    accept(deliver(dish(dishes["croquettes"], 2)).id)
    run("sale.order.print_bill", {"order_id": str(Check.objects.get().id)}, employee())
    bill = PrintJob.objects.get(document_type="prebill").document
    assert [(item["name"], item.get("notes")) for item in bill["items"]] == [
        ("Croquettes", None),
        ("Delivery", f"{WHERE} · +34 600 111 222"),
    ]


def test_a_free_delivery_still_carries_where_it_goes(open_all_day, dishes):
    make_delivery_zone("Old town", "28001")
    accept(deliver(dish(dishes["cola"])).id)
    assert check_lines(Check.objects.get())[-1] == ("Delivery", 1, f"{WHERE} · +34 600 111 222", 0, "restaurant.delivery")


def test_the_check_speaks_the_business_s_language_whoever_accepts(open_all_day, dishes, centre):
    Hub.objects.filter(slug=A.key).update(language="es")
    sent = deliver(dish(dishes["croquettes"], 2))
    deleted_card()
    accept(sent.id)
    check = Check.objects.get()
    assert (check.label, check_lines(check)[-1][0]) == ("A domicilio · 13:30", "Envío")


def test_a_deleted_card_is_accepted_without_a_customer_and_its_note_has_no_phone(open_all_day, dishes, centre):
    sent = deliver(dish(dishes["croquettes"], 2))
    deleted_card()
    assert accept(sent.id).status == "accepted"
    check = Check.objects.get()
    assert (check.label, linked_customer(check), OrderLink.objects.count()) == ("Delivery · 1:30\u202fPM", None, 0)
    assert check_lines(check)[-1][2] == WHERE


def test_a_merged_card_s_order_opens_the_check_of_the_card_that_stays(open_all_day, dishes, centre):
    sent = deliver(dish(dishes["croquettes"], 2))
    stays = run("customer.customer.create", {"name": "Ana García López", "phone": "600999888"}, employee())
    absorbed = Order.objects.get().customer_id
    run("online_order.customer.reassign", {"id": str(stays.id), "absorbed_id": str(absorbed)}, system_context(A))
    accept(sent.id)
    check = Check.objects.get()
    assert (check.label, linked_customer(check)) == ("Ana García López · 1:30\u202fPM", stays.id)
    assert check_lines(check)[-1][2] == f"{WHERE} · +34 600 999 888"


def test_the_note_keeps_to_the_length_sales_allows(open_all_day, dishes, centre):
    accept(deliver(dish(dishes["croquettes"], 2), address="A" * 255).id)
    note = check_lines(Check.objects.get())[-1][2]
    assert (len(note), note[:3]) == (255, "AAA")


def test_without_an_address_it_is_refused_and_nothing_is_written(open_all_day, dishes, centre):
    sent = deliver(dish(dishes["croquettes"], 2))
    Order.objects.update(address="", postal_code="")
    with translation.override("es"), pytest.raises(Conflict) as refused:
        accept(sent.id)
    assert (refused.value.code, refused.value.message) == (
        "online_order.no_delivery_address",
        "Este encargo ya no tiene dirección de entrega: recházalo.",
    )
    assert (Order.objects.get().status, Check.objects.count(), events("sale.order.fired")) == ("pending", 0, [])
    assert run("online_order.order.reject", {"id": str(sent.id)}).status == "rejected"


def accepted_by(client, person, order_id):
    client.force_login(person)
    return post(client, "/online_order/orders/accept", {"id": str(order_id)})


@pytest.mark.parametrize("role", ["hub_employee", "hub_owner"])
def test_accepting_it_is_no_sale_at_an_open_price_on_the_record_of_approvals(
    client, make_user, role, open_all_day, dishes, centre
):
    sent = deliver(dish(dishes["croquettes"], 2))

    assert accepted_by(client, make_user("ana", host=A.key, role=role), sent.id).status_code == 200

    assert check_lines(Check.objects.get())[-1][0] == "Delivery"
    assert list(Approval.objects.values_list("operation", flat=True)) == []


def test_the_employee_who_accepted_it_still_asks_a_manager_to_sell_at_an_open_price(
    client, make_user, open_all_day, dishes, centre
):
    accepted_by(client, make_user("ana", host=A.key, role="hub_employee"), deliver(dish(dishes["croquettes"], 2)).id)
    line = {"order_id": str(Check.objects.get().id), "unit_price": 250, "tax_category_key": "restaurant.food"}

    refused = post(client, "/sale/orders/add_open_line", line)

    assert (refused.status_code, refused.json()["error"]["code"]) == (403, "requires_elevation")
    assert len(check_lines(Check.objects.get())) == 2
