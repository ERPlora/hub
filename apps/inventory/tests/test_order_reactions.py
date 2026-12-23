"""The stock's reaction to Sales orders (INVENTORY-F39): a delivered order lowers each of its products once, by the boxes
or the real weight it delivered, with the order as reference."""

import uuid
from decimal import Decimal

from live.context import system_context
from live.operations import get

from apps.inventory import events
from apps.inventory.models import SaleStock, StockMovement
from apps.inventory.schemas.movements import MovementListIn
from apps.inventory.tests.test_services import clear_outbox, configure, create, event_names, general, stock_of

from .conftest import A, HUB_DB

#: The general tax category every product of these tests takes, created before each test.
__all__ = ["general"]

pytestmark = HUB_DB

DELIVERED = "sales_order.order.delivered"


def delivered(order_id, *lines, number="P-2026-0142", invoice="FACT-2026-000871"):
    """Hands Sales orders' event of a delivered order to Inventory, as the relay does."""
    payload = {
        "id": str(order_id),
        "number": number,
        "invoice_id": str(uuid.uuid7()),
        "invoice_number": invoice,
        "customer_id": str(uuid.uuid7()),
        "total": 33981,
        "lines": [{"product_id": str(product_id), "quantity": quantity} for product_id, quantity in lines],
    }
    return events.react(A, DELIVERED, payload)


def test_it_reacts_to_a_delivered_order():
    assert events.REACTIONS[DELIVERED] == "inventory.stock.apply_delivery"


def test_a_delivered_order_lowers_its_boxes_and_its_real_kilos_with_the_order_as_reference():
    beer = create("Cerveza rubia caja 24 × 33 cl", initial_stock="140")
    loin = create("Lomo de cerdo caja", unit="kg", initial_stock="160", box_weight="5")
    order = uuid.uuid7()
    clear_outbox()

    result = delivered(order, (beer.id, "10"), (loin.id, "10.35"))

    assert (result.sale_id, result.state, result.applied, result.movements) == (order, "moved", True, 2)
    assert (stock_of(beer.id), stock_of(loin.id)) == (Decimal("130"), Decimal("149.65"))
    movement = StockMovement.objects.get(product_id=loin.id, movement_type="sale")
    assert (movement.qty, movement.reference, movement.actor) == (Decimal("-10.35"), str(order), "system")
    seen = SaleStock.objects.get(sale_id=order)
    assert (seen.is_order, seen.sale_number, seen.document_number) == (True, "P-2026-0142", "FACT-2026-000871")
    listed = get("inventory.movement.list")(system_context(A), MovementListIn(product_id=loin.id, movement_type="sale"))
    assert [row.reference_label for row in listed.rows] == ["P-2026-0142 · FACT-2026-000871"]
    assert event_names() == [events.STOCK_CHANGED, events.STOCK_CHANGED]


def test_the_same_order_delivered_twice_lowers_once():
    beer = create("Cerveza rubia caja 24 × 33 cl", initial_stock="140")
    order = uuid.uuid7()
    delivered(order, (beer.id, "10"))

    again = delivered(order, (beer.id, "10"))

    assert (again.applied, again.movements, stock_of(beer.id)) == (False, 0, Decimal("130"))


def test_a_service_a_product_without_stock_control_or_one_that_is_gone_moves_nothing():
    delivery = create("Porte", product_type="service")
    loose = create("Hielo", initial_stock="5", track_stock=False)
    order = uuid.uuid7()

    result = delivered(order, (delivery.id, "1"), (loose.id, "2"), (uuid.uuid7(), "3"))

    assert (result.state, result.movements, stock_of(loose.id)) == ("unmoved", 0, Decimal("5"))


def test_without_selling_without_stock_a_product_that_does_not_reach_is_not_lowered():
    configure(allow_sell_without_stock=False)
    tonic = create("Tónica caja 24 × 20 cl", initial_stock="4")
    beer = create("Cerveza rubia caja 24 × 33 cl", initial_stock="140")

    result = delivered(uuid.uuid7(), (tonic.id, "6"), (beer.id, "2"))

    assert (result.movements, stock_of(tonic.id), stock_of(beer.id)) == (1, Decimal("4"), Decimal("138"))


def test_with_selling_without_stock_on_it_goes_below_zero():
    configure(allow_sell_without_stock=True)
    tonic = create("Tónica caja 24 × 20 cl", initial_stock="4")

    delivered(uuid.uuid7(), (tonic.id, "6"))

    assert stock_of(tonic.id) == Decimal("-2")


def test_only_the_platform_runs_it():
    reaction = get("inventory.stock.apply_delivery")
    assert reaction.permission == "inventory.system"
    assert system_context(A).has(reaction.permission)
