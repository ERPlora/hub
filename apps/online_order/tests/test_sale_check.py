"""The one way an online order's lines enter a check of Sales: each dish or set menu by its ids, priced by Sales, and the
check's pending round sent to the kitchen with the channel the order says."""

import pytest
from live.models import OutboxEvent

from apps.online_order.models import OrderLine
from apps.online_order.sale_check import into_sale_check
from apps.sale.models.orders import Order as Check

from .conftest import HUB_DB, employee, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


@pytest.mark.parametrize("channel", ["dine_in", "takeaway"])
def test_the_lines_go_in_at_sales_prices_and_the_round_goes_with_its_channel(dishes, menu_of_the_day, channel):
    combo, lentils, hake = menu_of_the_day
    check_id = run("sale.order.open", {"label": "Ana"}, employee()).id
    lines = [
        OrderLine(product_id=dishes["croquettes"].id, name="Old name", quantity=2, unit_price=1, notes="No salt"),
        OrderLine(
            combo_id=combo.id,
            name="Menu of the day",
            quantity=1,
            unit_price=1,
            picks=[{"option_id": str(lentils.id), "quantity": 1}, {"option_id": str(hake.id), "quantity": 1}],
        ),
    ]
    into_sale_check(employee(), check_id, lines, channel)
    check = Check.objects.get(pk=check_id)
    assert [(line.name, int(line.quantity), line.notes, line.unit_price) for line in check.lines.order_by("position")] == [
        ("Croquettes", 2, "No salt", 750),
        ("Menu of the day", 1, "", 1350 + 200),
    ]
    [fired] = OutboxEvent.objects.filter(name="sale.order.fired").values_list("payload", flat=True)
    assert (fired["order_id"], fired["channel"], fired["label"]) == (str(check_id), channel, "Ana")
