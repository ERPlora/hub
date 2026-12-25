"""Saving, changing and cancelling an order (SALES_ORDER-F05, F10, F11): each line at the customer's price of today,
the totals closed once per rate, a number per order and its events in the outbox."""

import datetime as dt
import uuid
from decimal import Decimal

import pytest
from django.utils import timezone
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.sales_order.models import SalesOrder

from .conftest import HUB_DB, ctx_for, lines, product, run, take

pytestmark = HUB_DB


def outbox() -> list[tuple[str, dict]]:
    """The events of Sales orders in the outbox, in their order."""
    recorded = OutboxEvent.objects.filter(name__startswith="sales_order.").order_by("created_at", "id")
    return [(event.name, event.payload) for event in recorded]


@pytest.fixture
def thursday(monkeypatch):
    """Thursday 10 December 2026 at noon in Madrid."""
    monkeypatch.setattr(timezone, "now", lambda: dt.datetime(2026, 12, 10, 11, 0, tzinfo=dt.UTC))


def test_an_order_is_saved_pending_with_its_lines_at_the_customer_s_price(shop, thursday):
    order = take(shop.plaza, (shop.beer, 10), (shop.cola, 4), (shop.water, 6, "5"))

    assert (order.number, order.status, order.customer_name, order.taken_by_name) == (
        "P-2026-0001",
        "pending",
        "Bar La Plaza",
        "tester",
    )
    # The beer at the hospitality price list's 15,96 €; the rest at the catalog's.
    assert [(line.name, line.boxes, line.unit_price, line.discount, line.amount) for line in order.lines] == [
        ("Cerveza rubia caja 24 × 33 cl", 10, 1596, Decimal("0.00"), 15960),
        ("Refresco de cola caja 24 × 33 cl", 4, 1440, Decimal("0.00"), 5760),
        ("Agua mineral caja 24 × 50 cl", 6, 690, Decimal("5.00"), 3936),
    ]
    assert [(rate.rate, rate.base, rate.tax) for rate in order.rates] == [
        (Decimal("21.00"), 21720, 4561),
        (Decimal("10.00"), 3936, 394),
    ]
    assert (order.base_amount, order.tax_amount, order.total_amount, order.estimated) == (25656, 4955, 30611, False)
    # Delivered the next weekday: Friday.
    assert order.delivery_date == dt.date(2026, 12, 11)
    [(name, payload)] = outbox()
    assert (name, payload) == (
        "sales_order.order.created",
        {"id": str(order.id), "number": "P-2026-0001", "customer_id": str(shop.plaza.id), "total": 30611},
    )


def test_the_numbers_follow_each_other_within_the_year(shop, thursday):
    numbers = [take(shop.arcos, (shop.beer, 1)).number for _ in range(3)]
    assert numbers == ["P-2026-0001", "P-2026-0002", "P-2026-0003"]


def test_a_product_sold_by_weight_is_ordered_in_boxes_and_its_total_is_an_estimate(shop):
    order = take(shop.arcos, (shop.loin, 2), (shop.beer, 1))

    loin = order.lines[0]
    assert (loin.weighed, loin.boxes, loin.box_weight, loin.kilos, loin.unit_price, loin.amount) == (
        True,
        2,
        Decimal("5.000"),
        None,
        810,
        8100,
    )
    assert (order.estimated, order.to_weigh, [rate.estimated for rate in order.rates]) == (True, 1, [False, True])


def test_the_delivery_day_and_the_note_are_kept(shop, thursday):
    order = take(shop.arcos, (shop.beer, 1), delivery_date="2026-12-14", note="  Por la tarde ")
    assert (order.delivery_date, order.note) == (dt.date(2026, 12, 14), "Por la tarde")


def test_a_delivery_before_today_is_refused(shop, thursday):
    with pytest.raises(InvalidPayload) as refused:
        take(shop.arcos, (shop.beer, 1), delivery_date="2026-12-09")
    assert list(refused.value.fields) == ["delivery_date"]
    assert not SalesOrder.objects.exists()


def test_a_customer_that_is_not_there_is_refused_under_its_field(shop):
    with pytest.raises(InvalidPayload) as refused:
        run("sales_order.order.create", {"customer_id": str(uuid.uuid7()), "lines": [{"product_id": str(shop.beer.id), "boxes": 1}]})
    assert list(refused.value.fields) == ["customer_id"]


def test_a_product_that_is_not_sold_any_more_is_refused_by_its_line(shop):
    run("inventory.product.update", {"id": str(shop.cola.id), "is_active": False})
    with pytest.raises(Conflict) as refused:
        take(shop.arcos, (shop.beer, 1), (shop.cola, 2))
    assert (refused.value.code, list(refused.value.fields)) == ("sales_order.product_gone", ["lines.1.product_id"])
    assert "Refresco de cola" in refused.value.message


def test_a_change_replaces_the_lines_at_today_s_prices_and_keeps_the_rest(shop):
    order = take(shop.plaza, (shop.beer, 10), note="Por la tarde")
    run("pricing.price_item.update", {"id": str(_price_item(shop)), "price": 1500})
    OutboxEvent.objects.all().delete()

    changed = run(
        "sales_order.order.update",
        {"number": order.number, "lines": [{"product_id": str(shop.beer.id), "boxes": 12}, {"product_id": str(shop.cola.id), "boxes": 2}]},
    )

    assert [(line.name, line.boxes, line.unit_price) for line in changed.lines] == [
        ("Cerveza rubia caja 24 × 33 cl", 12, 1500),
        ("Refresco de cola caja 24 × 33 cl", 2, 1440),
    ]
    assert (changed.number, changed.note, changed.total_amount) == (order.number, "Por la tarde", 25265)
    assert [name for name, _payload in outbox()] == ["sales_order.order.updated"]


def test_each_line_takes_the_volume_price_its_boxes_reach_also_when_its_boxes_change(shop):
    # PRICING-F07: «Tarifa Hostelería» has the beer at 15,96 € the box and, from 10 boxes, at 14,90 €.
    run("pricing.price_item.add", {"price_list_id": str(shop.price_list.id), "product": "CER-01", "price": 1490, "min_quantity": "10"})

    order = take(shop.plaza, (shop.beer, 12))
    assert ([(line.boxes, line.unit_price, line.amount) for line in order.lines], order.base_amount) == ([(12, 1490, 17880)], 17880)

    changed = run("sales_order.order.update", {"id": str(order.id), "lines": lines((shop.beer, 9))})
    assert ([(line.boxes, line.unit_price, line.amount) for line in changed.lines], changed.base_amount) == ([(9, 1596, 14364)], 14364)

def test_a_line_without_a_typed_discount_takes_the_one_of_its_price_lists_rule(shop):
    # PRICING-F10 and F13: «buy 2, get 1» for everything; a discount typed in the line prevails, also a typed 0.
    run(
        "pricing.rule.create",
        {"code": "3X2", "name": "Compra 2, llévate 1", "rule_type": "buy_x_get_y", "buy_quantity": 2, "get_quantity": 1},
    )

    order = take(shop.arcos, (shop.cola, 6), (shop.water, 6, "0"), (shop.beer, 2))

    assert [(line.boxes, line.unit_price, line.discount, line.rule, line.amount) for line in order.lines] == [
        (6, 1440, Decimal("33.33"), "Compra 2, llévate 1", 5760),
        (6, 690, Decimal("0.00"), "", 4140),
        (2, 1680, Decimal("0.00"), "", 3360),
    ]
    changed = run("sales_order.order.update", {"id": str(order.id), "lines": lines((shop.cola, 7))})
    assert [(line.discount, line.rule, line.amount) for line in changed.lines] == [
        (Decimal("28.57"), "Compra 2, llévate 1", 7203)
    ]


def test_the_order_says_which_discounts_were_typed_also_a_typed_0(shop):
    # SALES_ORDER-F10: a line saved with a typed 0 and none of its rule reads apart from one that had no rule.
    run("pricing.rule.create", {"code": "VOL", "name": "10 % desde 5", "rule_type": "percent", "percent": "10", "min_quantity": "5"})

    order = take(shop.arcos, (shop.cola, 6), (shop.water, 6, "0"), (shop.beer, 2, "5"))

    assert [(line.discount, line.rule, line.discount_typed) for line in order.lines] == [
        (Decimal("10.00"), "10 % desde 5", False),
        (Decimal("0.00"), "", True),
        (Decimal("5.00"), "", True),
    ]
    again = run("sales_order.order.get", {"id": str(order.id)})
    assert [line.discount_typed for line in again.lines] == [False, True, True]


def test_a_change_of_the_note_alone_keeps_the_prices(shop):
    order = take(shop.plaza, (shop.beer, 10))
    run("pricing.price_item.update", {"id": str(_price_item(shop)), "price": 1500})

    changed = run("sales_order.order.update", {"id": str(order.id), "note": "Llamar antes"})

    assert (changed.note, changed.lines[0].unit_price) == ("Llamar antes", 1596)


def test_an_order_cancelled_stays_in_the_list_and_cannot_be_changed(shop):
    order = take(shop.arcos, (shop.beer, 1))
    OutboxEvent.objects.all().delete()

    cancelled = run("sales_order.order.cancel", {"number": order.number})

    assert cancelled.status == "cancelled"
    assert outbox() == [("sales_order.order.cancelled", {"id": str(order.id), "number": order.number})]
    for name, extra in (("sales_order.order.update", {"note": "x"}), ("sales_order.order.cancel", {})):
        with pytest.raises(Conflict) as refused:
            run(name, {"id": str(order.id), **extra})
        assert refused.value.code == "sales_order.order_not_pending"


def test_an_order_that_is_not_there_is_not_found(shop):
    with pytest.raises(NotFound):
        run("sales_order.order.cancel", {"number": "P-2026-9999"})


def test_an_employee_takes_orders_and_whoever_only_views_cannot(shop):
    assert take(shop.arcos, (shop.beer, 1), ctx=ctx_for("hub_employee")).status == "pending"
    with pytest.raises(PermissionDenied):
        take(shop.arcos, (shop.beer, 1), ctx=ctx_for("hub_accountant"))


def _price_item(shop):
    [item] = run("pricing.price_item.list", {"price_list_id": str(shop.price_list.id)}).rows
    return item.id


def test_a_product_priced_for_a_hundred_units_is_saved_at_that_price_and_rounded_once(shop):
    screws = product("Tornillo", "TOR-01", 350, unit="ud", price_quantity="100", pricing_unit="ud")
    clips = product("Clip", "CLI-01", 3, unit="ud", price_quantity="100", pricing_unit="ud")

    order = take(shop.arcos, (screws, 100), (clips, 500))
    more = take(shop.arcos, (screws, 250))

    assert [(line.unit_price, line.price_quantity, line.amount) for line in order.lines] == [
        (350, Decimal("100.000"), 350),
        (3, Decimal("100.000"), 15),
    ]
    assert [line.amount for line in more.lines] == [875]
    assert order.base_amount == 365


def test_a_product_without_its_tax_rule_refuses_the_order_saying_which_rule_is_missing(shop):
    run("tax.category.create", {"key": "shop.flowers", "name": "Flores"})
    roses = product("Rosas", "ROS-01", 900, tax="shop.flowers")

    with pytest.raises(Conflict) as refused:
        take(shop.arcos, (shop.beer, 2), (roses, 3))

    said = (
        "“Rosas” cannot be ordered yet: no tax rule applies to its tax category “Flores” here. Create its rule in "
        "Taxes › Rules."
    )
    assert (refused.value.code, refused.value.fields) == ("sales_order.no_tax_rule", {"lines.1.product_id": said})
    assert SalesOrder.objects.count() == 0
