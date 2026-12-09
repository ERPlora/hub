"""A dish sold by a measure (a kilo, a litre, an hour) on the table's page, as the till sells it.

The menu says what its price is for («32,00 € / kg»), the unit its quantity is typed in and that unit's step, and how
many of its price's quantity one of its unit is, so the page prices what is typed as the server does. The order keeps
the quantity typed in that unit, priced as Sales prices a line (price × how many price quantities, rounded once to the
cent), and accepting it puts that quantity into the table's check. A quantity off its unit's step is refused, as is a
part of a dish sold by the unit, or more than twenty of it.
"""

from decimal import Decimal

import pytest
from live.errors import Conflict, InvalidPayload

from apps.combo.tests.conftest import make_product
from apps.online_order.models import Order, OrderLine
from apps.sale.models.orders import Order as Check
from apps.table.models import TableSession

from .conftest import HUB_DB, dish, employee, run, send, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


@pytest.fixture
def prawns():
    """Grilled prawns at 32,00 € the kilo, shown on the menu under «Seafood»."""
    from apps.inventory.models import Category, ProductCategory

    seafood = Category.objects.create(name="Seafood", slug="seafood", order=5)
    product = make_product("Prawns", price=3200, sku="PRAWN", unit="kg", pricing_unit="kg")
    ProductCategory.objects.create(product=product, category=seafood)
    return product


def menu_item(code: str, name: str):
    read = run("online_order.public.menu", {"code": code}, visitor())
    return next(item for group in read.groups for item in group.items if item.name == name)


def test_the_menu_says_what_a_weighed_dish_s_price_is_for_and_how_its_quantity_is_typed(table_code, dishes, prawns):
    weighed = menu_item(table_code, "Prawns")
    assert (weighed.price, weighed.price_quantity, weighed.pricing_unit) == (3200, 1, "kg")
    assert (weighed.unit, weighed.step, weighed.price_ratio) == ("kg", Decimal("0.001"), (1, 1))
    portion = menu_item(table_code, "Croquettes")
    assert (portion.unit, portion.step, portion.price_quantity, portion.pricing_unit, portion.price_ratio) == (
        "ud",
        1,
        1,
        "ud",
        (1, 1),
    )


def test_a_price_for_another_quantity_says_how_many_of_it_one_unit_is(table_code, prawns):
    # Ham sold by the kilo at 6,50 € the 100 g: one kilo is ten times its price.
    make_product("Ham", price=650, sku="HAM", unit="kg", pricing_unit="g", price_quantity=Decimal("100"))
    ham = menu_item(table_code, "Ham")
    assert (ham.price, ham.price_quantity, ham.pricing_unit) == (650, 100, "g")
    assert (ham.unit, ham.price_ratio) == ("kg", (10, 1))


def test_half_a_kilo_is_ordered_in_its_unit_at_the_price_of_half_a_kilo(table_code, dishes, prawns):
    sent = send(table_code, dish(prawns, "0.5"), dish(dishes["cola"], 2))
    assert sent.total == 1600 + 2 * 250
    rows = list(OrderLine.objects.order_by("position").values_list("name", "quantity", "unit", "unit_price"))
    assert rows == [("Prawns", Decimal("0.500"), "kg", 3200), ("Cola", Decimal("2.000"), "ud", 250)]


def test_a_weight_is_priced_once_to_the_nearest_cent(table_code, prawns):
    # 0,532 kg × 32,00 € = 17,024 €; 0,533 kg = 17,056 €.
    assert send(table_code, dish(prawns, "0.532")).total == 1702
    assert send(table_code, dish(prawns, "0.533")).total == 1706


def test_the_staff_and_the_customer_read_the_unit_of_what_was_ordered(table_code, prawns):
    sent = send(table_code, dish(prawns, "0.75"))
    waiting = run("online_order.order.get", {"id": str(sent.id)}, employee())
    assert [(line.name, line.quantity, line.unit) for line in waiting.lines] == [("Prawns", Decimal("0.750"), "kg")]
    own = run("online_order.public.orders", {"code": table_code, "ids": [str(sent.id)]}, visitor()).orders[0]
    assert [(line.quantity, line.unit) for line in own.lines] == [(Decimal("0.750"), "kg")]


def test_accepting_it_puts_the_weight_into_the_table_s_check_at_sales_price(table_code, prawns):
    sent = send(table_code, dish(prawns, "0.532"))
    run("online_order.order.accept", {"id": str(sent.id)}, employee())
    session = TableSession.objects.get(status="open")
    line = Check.objects.get(pk=session.order_id).lines.get()
    assert (line.name, line.quantity, line.unit, line.line_total) == ("Prawns", Decimal("0.532"), "kg", 1702)


def test_a_quantity_off_the_step_of_its_unit_saves_nothing(table_code, dishes):
    from apps.inventory.models import Category, ProductCategory

    saffron = make_product("Saffron", price=40, sku="SAFF", unit="g", pricing_unit="g")
    ProductCategory.objects.create(product=saffron, category=Category.objects.get(slug="starters"))
    with pytest.raises(Conflict) as refused:
        send(table_code, dish(dishes["cola"]), dish(saffron, "1.5"))
    assert (refused.value.code, list(refused.value.fields)) == ("sale.quantity_off_grid", ["lines.1"])
    assert "(1 g)" in refused.value.message
    assert Order.objects.count() == 0


@pytest.mark.parametrize("quantity", ["0.5", "1.5"])
def test_part_of_a_dish_sold_by_the_unit_saves_nothing(table_code, dishes, quantity):
    with pytest.raises(Conflict) as refused:
        send(table_code, dish(dishes["croquettes"], quantity))
    assert (refused.value.code, list(refused.value.fields)) == ("sale.quantity_off_grid", ["lines.0"])
    assert Order.objects.count() == 0


def test_more_than_twenty_of_a_dish_sold_by_the_unit_saves_nothing(table_code, dishes, prawns):
    assert send(table_code, dish(dishes["cola"], 20), dish(prawns, "21")).total == 20 * 250 + 21 * 3200
    with pytest.raises(InvalidPayload) as refused:
        send(table_code, dish(dishes["cola"], 21))
    assert refused.value.fields == {"lines.0": "At most 20 of each dish or set menu."}
    assert Order.objects.count() == 1
