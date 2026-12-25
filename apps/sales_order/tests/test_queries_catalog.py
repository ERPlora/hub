"""What a customer can order (SALES_ORDER-F02, F03): the catalog by category or search, and what they usually order
with the boxes of the last time and their last order, each product priced for them with its VAT and its stock."""

import uuid
from decimal import Decimal

from .conftest import HUB_DB, ctx_for, product, run, take

pytestmark = HUB_DB


def catalog(customer_card, **asked):
    return run("sales_order.order.catalog", {"customer_id": str(customer_card.id), **asked})


def usual(customer_card):
    return run("sales_order.order.usual", {"customer_id": str(customer_card.id)})


def prices(customer_card, *product_ids, boxes: int = 1):
    asked = {"product_ids": [str(each) for each in product_ids], "boxes": [boxes] * len(product_ids)}
    return run("sales_order.order.prices", {"customer_id": str(customer_card.id), **asked})


def test_the_catalog_has_every_product_on_sale_priced_for_the_customer_by_name(shop):
    page = catalog(shop.plaza)

    assert page.total == 4
    assert [(row.name, row.price, row.tax_rate) for row in page.rows] == [
        ("Agua mineral caja 24 × 50 cl", 690, Decimal("10.00")),
        ("Cerveza rubia caja 24 × 33 cl", 1596, Decimal("21.00")),
        ("Lomo de cerdo caja", 810, Decimal("10.00")),
        ("Refresco de cola caja 24 × 33 cl", 1440, Decimal("21.00")),
    ]
    assert page.price_list == "Tarifa Hostelería"
    assert catalog(shop.arcos).price_list is None


def test_a_product_sold_by_weight_says_its_box_and_its_stock_in_kilos(shop):
    loin = next(row for row in catalog(shop.plaza).rows if row.name == "Lomo de cerdo caja")
    assert (loin.weighed, loin.unit, loin.box_weight, loin.stock, loin.price) == (
        True,
        "kg",
        Decimal("5.000"),
        Decimal("160.000"),
        810,
    )


def test_the_stock_says_when_a_product_is_at_its_minimum_or_has_none(shop):
    product("Tónica caja 24 × 20 cl", "TON-01", 1560, initial_stock="4", low_stock_threshold="5")
    product("Calamares caja 6 × 1 kg", "CAL-01", 4620, initial_stock="0")
    product("Hielo", "HIE-01", 300, track_stock=False)

    flags = {row.name: (row.low_stock, row.out_of_stock) for row in catalog(shop.arcos).rows}

    assert flags["Tónica caja 24 × 20 cl"] == (True, False)
    assert flags["Calamares caja 6 × 1 kg"] == (False, True)
    assert flags["Hielo"] == (False, False)
    assert flags["Cerveza rubia caja 24 × 33 cl"] == (False, False)


def test_the_catalog_is_searched_and_filtered_by_category(shop):
    drinks = run("inventory.category.create", {"name": "Bebidas"})
    run("inventory.product.update", {"id": str(shop.beer.id), "category_ids": [str(drinks.id)]})

    assert [row.name for row in catalog(shop.arcos, search="cola").rows] == ["Refresco de cola caja 24 × 33 cl"]
    by_category = catalog(shop.arcos, category_id=str(drinks.id))
    assert [row.name for row in by_category.rows] == ["Cerveza rubia caja 24 × 33 cl"]
    assert [category.name for category in by_category.categories] == ["Bebidas"]


def test_a_product_not_on_sale_is_not_in_the_catalog(shop):
    run("inventory.product.update", {"id": str(shop.cola.id), "is_active": False})
    assert "Refresco de cola caja 24 × 33 cl" not in [row.name for row in catalog(shop.arcos).rows]


def test_the_catalog_says_the_boxes_of_the_last_time(shop):
    take(shop.plaza, (shop.beer, 10))
    take(shop.plaza, (shop.beer, 12), (shop.cola, 4))

    last = {row.name: row.last_boxes for row in catalog(shop.plaza).rows}

    assert (last["Cerveza rubia caja 24 × 33 cl"], last["Refresco de cola caja 24 × 33 cl"], last["Agua mineral caja 24 × 50 cl"]) == (12, 4, None)


def test_the_usual_products_are_the_most_ordered_first_with_the_last_order(shop):
    take(shop.plaza, (shop.cola, 2))
    take(shop.plaza, (shop.beer, 10), (shop.cola, 4))
    last = take(shop.plaza, (shop.beer, 12), (shop.water, 6))
    cancelled = take(shop.plaza, (shop.loin, 1))
    run("sales_order.order.cancel", {"id": str(cancelled.id)})

    found = usual(shop.plaza)

    assert [(row.name, row.last_boxes, row.price) for row in found.rows] == [
        ("Cerveza rubia caja 24 × 33 cl", 12, 1596),
        ("Refresco de cola caja 24 × 33 cl", 4, 1440),
        ("Agua mineral caja 24 × 50 cl", 6, 690),
    ]
    assert (found.last_order.number, [(line.product_id, line.boxes) for line in found.last_order.lines]) == (
        last.number,
        [(shop.beer.id, 12), (shop.water.id, 6)],
    )
    assert found.price_list == "Tarifa Hostelería"


def test_a_new_customer_has_no_usual_products(shop):
    found = usual(shop.arcos)
    assert (found.rows, found.last_order) == ([], None)


def test_a_usual_product_no_longer_on_sale_is_left_out(shop):
    take(shop.plaza, (shop.beer, 10), (shop.cola, 4))
    run("inventory.product.update", {"id": str(shop.cola.id), "is_active": False})
    assert [row.name for row in usual(shop.plaza).rows] == ["Cerveza rubia caja 24 × 33 cl"]


def test_the_products_of_an_order_take_the_price_of_another_customer_as_their_catalog_rows(shop):
    for customer_card in (shop.plaza, shop.arcos):
        by_catalog = {row.product_id: (row.price, row.tax_rate, row.out_of_stock) for row in catalog(customer_card).rows}
        found = prices(customer_card, shop.cola.id, shop.beer.id)
        assert [(row.product_id, row.price, row.tax_rate, row.out_of_stock) for row in found.rows] == [
            (shop.cola.id, *by_catalog[shop.cola.id]),
            (shop.beer.id, *by_catalog[shop.beer.id]),
        ]
    assert [row.price for row in prices(shop.plaza, shop.beer.id).rows] == [1596]
    assert [row.price for row in prices(shop.arcos, shop.beer.id).rows] == [1680]


def test_the_products_of_an_order_are_priced_for_their_boxes_at_the_volume_price_they_reach(shop):
    run("pricing.price_item.add", {"price_list_id": str(shop.price_list.id), "product": "CER-01", "price": 1490, "min_quantity": "10"})

    assert [prices(shop.plaza, shop.beer.id, boxes=boxes).rows[0].price for boxes in (9, 10, 12)] == [1596, 1490, 1490]
    assert catalog(shop.plaza, search="CER-01").rows[0].price == 1596

def test_a_product_of_an_order_no_longer_on_sale_has_no_price(shop):
    run("inventory.product.update", {"id": str(shop.cola.id), "is_active": False})
    found = prices(shop.arcos, shop.beer.id, shop.cola.id, uuid.uuid7())
    assert [row.name for row in found.rows] == ["Cerveza rubia caja 24 × 33 cl"]


def test_an_employee_reads_the_catalog(shop):
    page = run("sales_order.order.catalog", {"customer_id": str(shop.plaza.id)}, ctx_for("hub_employee"))
    assert page.total == 4
    assert run("sales_order.order.usual", {"customer_id": str(uuid.uuid7())}, ctx_for("hub_employee")).rows == []


NO_RULE = (
    "“{name}” cannot be ordered yet: no tax rule applies to its tax category “{category}” here. Create its rule in "
    "Taxes › Rules."
)


def test_a_product_without_its_tax_rule_is_still_listed(shop):
    before = catalog(shop.plaza)
    run("tax.settings.update", {"region_code": "ES-CN"})
    after = catalog(shop.plaza)
    assert (before.total, len(before.rows)) == (after.total, len(after.rows))


def test_a_product_without_its_tax_rule_has_no_price_and_says_which_rule_is_missing(shop):
    take(shop.plaza, (shop.beer, 10))
    run("tax.category.create", {"key": "shop.flowers", "name": "Flores"})
    roses = product("Rosas", "ROS-01", 900, tax="shop.flowers")

    rows = {row.name: row for row in catalog(shop.plaza).rows}

    assert [(row.price, row.tax_rate, row.no_tax_rule) for row in (rows["Rosas"], rows["Cerveza rubia caja 24 × 33 cl"])] == [
        (None, None, NO_RULE.format(name="Rosas", category="Flores")),
        (1596, Decimal("21.00"), ""),
    ]
    run("tax.settings.update", {"region_code": "ES-CN"})
    [beer] = usual(shop.plaza).rows
    assert (beer.price, beer.no_tax_rule) == (None, NO_RULE.format(name="Cerveza rubia caja 24 × 33 cl", category="Product — generic"))
    # The order on screen keeps the price it has: what cannot be priced is no new price for it.
    assert prices(shop.plaza, shop.beer.id, roses.id).rows == []
