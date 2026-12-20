"""An open-price line can be a service, not goods, like an online order's delivery charge: it is charged as any
other line, but the kitchen never cooks it. Without saying so, an open-price line is a dish the kitchen cooks, as one
off the menu keyed in by hand."""

import pytest
from live.models import OutboxEvent

from apps.sale.schemas.orders import OrderAddOpenLineIn
from apps.sale.tests.conftest import HUB_DB, run

pytestmark = HUB_DB


def open_line(order_id, **more):
    line = {"order_id": str(order_id), "tax_category_key": "product.generic", "unit_price": 250, "name": "Delivery"}
    return run("sale.order.add_open_line", {**line, **more})


def fired_items() -> list[tuple]:
    [fired] = OutboxEvent.objects.filter(name="sale.order.fired").values_list("payload", flat=True)
    return [(item["product_name"], item["is_service"]) for item in fired["items"]]


@pytest.mark.parametrize(("said", "is_service"), [({"is_service": True}, True), ({}, False)])
def test_an_open_price_line_is_a_service_only_when_it_says_so(said, is_service):
    order = run("sale.order.open", {})
    added = open_line(order.id, **said)
    assert [(line.name, line.is_service, line.line_total) for line in added.lines] == [("Delivery", is_service, 250)]
    assert added.provisional_total == 250
    run("sale.order.fire", {"order_id": str(order.id)})
    assert fired_items() == [("Delivery", is_service)]


def test_only_another_module_marks_it_never_the_assistant_the_api_docs_or_an_automation():
    """The mark is out of the schema the assistant, the API docs and the automation editor read: there, a dish keyed
    in by hand marked as a service by mistake would never reach the kitchen."""
    assert "is_service" not in OrderAddOpenLineIn.model_json_schema()["properties"]
