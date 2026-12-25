"""A menu to take away whose dishes are taxed differently goes in one line per dish (SALE-F12, COMBO-F09), and each dish's
line says the units the customer took: the times the dish was picked by the menus sold. Its ticket, its paper, its
invoice and what Inventory lowers say the same units, and the amounts do not change. The printed ticket, which has no
heading of its own for the menu, names it after each of its dishes."""

import pytest
from live.context import system_context
from live.models import OutboxEvent

from apps.invoice.models import InvoiceLine
from apps.sale import paper
from apps.sale.models.sales import SaleLine
from apps.sale.tests.conftest import HUB_DB, A, run
from apps.sale.tests.test_integration_invoice import ISSUER

pytestmark = HUB_DB

LETTERHEAD = {"name": "Bar Ana SL", "tax_id": "B12345674", "lines": ["Calle Mayor 1"]}


def setup(name: str, data: dict):
    return run(name, data, system_context(A))


@pytest.fixture
def gift_pack(product):
    """«Gift pack», 19,99 € to take away: «Drink», a green tea of 8,80 € at 10 % picked once or twice, and «Gift», a mug
    of 12,10 € at 21 %."""
    product("Green tea", "TEA", 880, "restaurant.food", initial_stock="10")
    product("Mug", "MUG", 1210, "product.generic", initial_stock="10")
    setup("combo.combo.create", {"name": "Gift pack", "price": 1999, "supply_kind": "goods"})
    setup("combo.group.create", {"combo": "Gift pack", "name": "Drink", "min_choices": 1, "max_choices": 2, "allow_repeat": True})
    setup("combo.group.create", {"combo": "Gift pack", "name": "Gift"})
    return {
        sku: str(setup("combo.option.create", {"combo": "Gift pack", "group": group, "product": sku}).id)
        for group, sku in (("Drink", "TEA"), ("Gift", "MUG"))
    }


def sell(options: dict, menus: int = 1, key: str = "gift-pack-sale"):
    order = run("sale.order.open", {"label": "Counter"})
    choices = [{"option_id": options["TEA"], "quantity": 2, "option_ids": []}, {"option_id": options["MUG"], "quantity": 1, "option_ids": []}]
    line = run("sale.order.add_combo_line", {"order_id": str(order.id), "combo": "Gift pack", "choices": choices})
    if menus > 1:
        [menu] = line.lines
        run("sale.order.update_line", {"order_id": str(order.id), "line_id": str(menu.id), "quantity": str(menus)})
    sale = run("sale.sale.complete", {"idempotency_key": key, "order_id": str(order.id), "payments": [{"method": "card"}]})
    return run("sale.sale.get", {"sale_id": str(sale.id)})


def units(lines) -> list[tuple[str, float]]:
    return [(line.name, float(line.quantity)) for line in sorted(lines, key=lambda line: line.position)]


def test_a_dish_picked_twice_is_two_units_on_its_line_and_its_ticket(gift_pack):
    sale = sell(gift_pack)
    assert units(SaleLine.objects.filter(sale_id=sale.id)) == [("Green tea", 2.0), ("Mug", 1.0)]
    assert sale.total == 1999
    _kind, document = paper.receipt(sale, letterhead=LETTERHEAD, footer="", duplicate=False)
    assert [(item["quantity"], item["total"]) for item in document["items"]] == [(2.0, 11.85), (1.0, 8.14)]


def test_two_menus_of_two_teas_are_four_teas_and_inventory_lowers_four(gift_pack):
    sale = sell(gift_pack, menus=2)
    assert units(SaleLine.objects.filter(sale_id=sale.id)) == [("Green tea", 4.0), ("Mug", 2.0)]
    assert sale.total == 2 * 1999
    completed = OutboxEvent.objects.filter(name="sale.sale.completed").order_by("-created_at", "-id").first().payload
    lowered = [(dish["product_name"], dish["quantity"]) for item in completed["items"] for dish in item["components"]]
    assert lowered == [("Green tea", "4.000"), ("Mug", "2.000")]


def test_the_invoice_of_the_sale_says_the_same_units_and_adds_up(gift_pack):
    run("invoice.issuer.update", ISSUER)
    sale = sell(gift_pack)
    lines = InvoiceLine.objects.filter(invoice_id=sale.invoice_id).order_by("position")
    assert [(line.description, float(line.quantity)) for line in lines] == [("Green tea", 2.0), ("Mug", 1.0)]
    assert sum(line.total_amount for line in lines) == 1999


def test_the_printed_ticket_names_the_menu_of_each_dish(gift_pack):
    sale = sell(gift_pack)
    _kind, document = paper.receipt(sale, letterhead=LETTERHEAD, footer="", duplicate=False)
    assert [item["name"] for item in document["items"]] == ["Green tea (Gift pack)", "Mug (Gift pack)"]


def test_an_option_of_a_dish_on_a_line_of_its_own_says_the_units_of_its_dish(gift_pack, product):
    """A spoon of honey (+0,50 € at 21 %) with each tea goes on a line of its own under the tea: two teas, two spoons."""
    tea = run("inventory.product.list", {"search": "TEA"}).rows[0]
    setup("modifier.group.create", {"name": "Extras", "max_choices": 1})
    honey = str(setup("modifier.option.create", {"group": "Extras", "name": "Honey", "price_delta": 50, "tax_category_key": "product.generic"}).id)
    setup("modifier.link.attach", {"group": "Extras", "product_id": str(tea.id)})
    order = run("sale.order.open", {"label": "Counter"})
    choices = [{"option_id": gift_pack["TEA"], "quantity": 2, "option_ids": [honey]}, {"option_id": gift_pack["MUG"], "quantity": 1, "option_ids": []}]
    run("sale.order.add_combo_line", {"order_id": str(order.id), "combo": "Gift pack", "choices": choices})
    sale = run("sale.sale.complete", {"idempotency_key": "gift-pack-honey", "order_id": str(order.id), "payments": [{"method": "card"}]})
    assert units(SaleLine.objects.filter(sale_id=sale.id)) == [("Green tea", 2.0), ("Honey", 2.0), ("Mug", 1.0)]
    assert sale.total == 1999 + 2 * 50

