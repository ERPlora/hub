"""A line a sheet of the till adds to a check again by the same attempt: a menu (SALE-F12, COMBO-F07), a dish with its
options (SALE-F11), an open price (SALE-F09) or a service at the amount typed (SALE-F38). The answer of the first was
lost on its way, and the till sends it again with its key. The retry answers the check with the line the first added,
and the line is on the check once."""

import pytest
from live.context import system_context
from live.errors import Conflict
from live.models import OutboxEvent

from apps.modifier.tests.burger import dress
from apps.sale.models.orders import OrderLine
from apps.sale.tests.conftest import A, run
from base.tenancy.tests.business import HUB_DB, HUB_DB_COMMITTED
from base.tenancy.tests.concurrency import at_once

pytestmark = HUB_DB
KEY = "sale-menu-0190c5a0-0001"
FOOD = "restaurant.food"


def setup(name: str, data: dict):
    return run(name, data, system_context(A))


@pytest.fixture
def menu(product):
    """«Menu of the day», 6,00 €: «Mains», hake or steak. The ids of its two options, by SKU."""
    product("Hake", "HAK", 1400, FOOD, initial_stock="10")
    product("Steak", "STK", 1800, FOOD, initial_stock="10")
    setup("combo.combo.create", {"name": "Menu of the day", "price": 600, "tax_category_key": FOOD})
    setup("combo.group.create", {"combo": "Menu of the day", "name": "Mains"})
    return {
        sku: str(setup("combo.option.create", {"combo": "Menu of the day", "group": "Mains", "product": sku}).id)
        for sku in ("HAK", "STK")
    }


def open_check(label: str = "Table 5") -> str:
    return str(run("sale.order.open", {"label": label}).id)


def add(order_id: str, option_id: str, **more):
    data = {"order_id": order_id, "combo": "Menu of the day", "choices": [{"option_id": option_id}], **more}
    return run("sale.order.add_combo_line", data)


def menu_lines() -> int:
    return OrderLine.objects.filter(combo_id__isnull=False).count()


def changed(order_id: str) -> int:
    return OutboxEvent.objects.filter(name="sale.order.changed", payload__order_id=order_id).count()


def test_a_menu_added_again_by_the_same_attempt_is_on_the_check_once(menu):
    order_id = open_check()
    first = add(order_id, menu["HAK"], attempt_key=KEY)
    said = changed(order_id)
    again = add(order_id, menu["HAK"], attempt_key=KEY)
    assert [line.id for line in again.lines] == [line.id for line in first.lines]
    assert (again.version, again.provisional_total) == (first.version, 600)
    assert menu_lines() == 1
    assert changed(order_id) == said


def test_a_menu_without_a_key_or_with_another_is_another_line(menu):
    order_id = open_check()
    add(order_id, menu["HAK"], attempt_key=KEY)
    add(order_id, menu["HAK"], attempt_key=f"{KEY}-other")
    add(order_id, menu["HAK"])
    assert menu_lines() == 3


def test_the_menus_key_with_other_dishes_is_refused_naming_the_menu_added(menu):
    order_id = open_check()
    add(order_id, menu["HAK"], attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        add(order_id, menu["STK"], attempt_key=KEY)
    assert refused.value.code == "sale.attempt_key_reused"
    assert refused.value.message == (
        "Menu of the day was already added to the check, as it was before your latest changes: adding it again adds "
        "another one."
    )
    assert menu_lines() == 1


def test_the_menus_key_sent_for_another_check_is_refused(menu):
    add(open_check(), menu["HAK"], attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        add(open_check("Table 6"), menu["HAK"], attempt_key=KEY)
    assert refused.value.code == "sale.attempt_key_reused"
    assert menu_lines() == 1


def test_a_menu_added_with_its_key_still_splits_into_its_units(menu):
    order_id = open_check()
    [line] = add(order_id, menu["HAK"], attempt_key=KEY).lines
    run("sale.order.update_line", {"order_id": order_id, "line_id": str(line.id), "quantity": "3"})
    split = run("sale.order.split_line", {"order_id": order_id, "line_id": str(line.id)})
    assert len(split.new_line_ids) == 2
    assert list(OrderLine.objects.exclude(attempt_key=None).values_list("id", flat=True)) == [line.id]


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("factory_data", "plan_with_room")
def test_a_menu_sent_three_times_at_once_by_the_same_attempt_is_added_once(menu):
    order_id = open_check()
    said = changed(order_id)

    def send():
        return add(order_id, menu["HAK"], attempt_key=KEY)

    results = at_once(send, send, send)
    assert not [result for result in results if isinstance(result, Exception)], results
    assert {tuple(line.id for line in result.lines) for result in results} == {
        tuple(OrderLine.objects.values_list("id", flat=True))
    }
    assert menu_lines() == 1
    assert changed(order_id) == said + 1


# ── The other lines a sheet adds: a dish with its options, an open price and a service at the amount typed ──────────


class Sheet:
    """What a sheet of the till adds to an open check: ``add`` sends it, ``other`` sends it with something changed, and
    ``name`` is the name of the line it adds."""

    def __init__(self, name: str, add, other):
        self.name, self.add, self.other = name, add, other


def _dish(product) -> Sheet:
    dish = product("Burger", "BUR", 800, FOOD, initial_stock="10")
    options = dress(setup, dish)

    def add(order_id: str, option: str = "rare", **more):
        data = {"order_id": order_id, "product": "BUR", "option_ids": [options["cheese"], options[option]], **more}
        return run("sale.order.add_line", data)

    return Sheet("Burger", add, lambda order_id, **more: add(order_id, "done", **more))


def _open_price(_product) -> Sheet:
    setup("sale.department.create", {"name": "Fruit", "tax_category_key": "product.super_reduced"})

    def add(order_id: str, unit_price: int = 250, **more):
        return run("sale.order.add_open_line", {"order_id": order_id, "department": "Fruit", "unit_price": unit_price, **more})

    return Sheet("Fruit", add, lambda order_id, **more: add(order_id, 300, **more))


def _service(_product) -> Sheet:
    setup(
        "service.service.create",
        {"name": "Colour", "pricing_type": "from", "price": 6500, "min_price": 4000, "max_price": 9000,
         "tax_category_key": "service.generic"},
    )

    def add(order_id: str, unit_price: int = 4500, **more):
        return run("sale.order.add_service_line", {"order_id": order_id, "service": "Colour", "unit_price": unit_price, **more})

    return Sheet("Colour", add, lambda order_id, **more: add(order_id, 5000, **more))


SHEETS = {"a dish with its options": _dish, "an open price": _open_price, "a service at the amount typed": _service}


@pytest.fixture(params=SHEETS.values(), ids=SHEETS.keys())
def sheet(request, product) -> Sheet:
    return request.param(product)


def test_a_line_added_again_by_the_same_attempt_is_on_the_check_once(sheet):
    order_id = open_check()
    first = sheet.add(order_id, attempt_key=KEY)
    said = changed(order_id)
    again = sheet.add(order_id, attempt_key=KEY)
    assert [line.id for line in again.lines] == [line.id for line in first.lines]
    assert (again.version, again.provisional_total) == (first.version, first.provisional_total)
    assert OrderLine.objects.count() == 1
    assert changed(order_id) == said


def test_a_line_without_a_key_or_with_another_is_another_line(sheet):
    order_id = open_check()
    sheet.add(order_id, attempt_key=KEY)
    sheet.add(order_id, attempt_key=f"{KEY}-other")
    sheet.add(order_id)
    assert OrderLine.objects.count() == 3


def test_the_lines_key_with_something_changed_is_refused_naming_the_line_added(sheet):
    order_id = open_check()
    sheet.add(order_id, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        sheet.other(order_id, attempt_key=KEY)
    assert refused.value.code == "sale.attempt_key_reused"
    assert refused.value.message == (
        f"{sheet.name} was already added to the check, as it was before your latest changes: adding it again adds "
        "another one."
    )
    assert OrderLine.objects.count() == 1


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("factory_data", "plan_with_room")
def test_a_line_sent_three_times_at_once_by_the_same_attempt_is_added_once(sheet):
    order_id = open_check()
    said = changed(order_id)

    def send():
        return sheet.add(order_id, attempt_key=KEY)

    results = at_once(send, send, send)
    assert not [result for result in results if isinstance(result, Exception)], results
    assert OrderLine.objects.count() == 1
    assert changed(order_id) == said + 1
