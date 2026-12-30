"""The order a delivery names, found before its card (SALES_ORDER-F06): by its id or its number, as the delivery finds
it; none said (a new order, by its customer and its lines), none."""

import pytest
from live.errors import NotFound

from .conftest import HUB_DB, run, take

pytestmark = HUB_DB

FIND = "sales_order.order.find"


def test_none_said_is_none():
    assert run(FIND, {}).id is None


def test_by_its_number_or_its_id_it_is_that_order(shop):
    order = take(shop.plaza, (shop.beer, 1))

    assert run(FIND, {"number": order.number}).id == order.id
    assert run(FIND, {"id": str(order.id)}).id == order.id


def test_an_order_that_does_not_exist_is_refused():
    with pytest.raises(NotFound) as refused:
        run(FIND, {"number": "P-2026-9999"})
    assert refused.value.message == "This order no longer exists."
