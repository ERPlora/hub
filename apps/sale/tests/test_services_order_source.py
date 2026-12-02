"""Where a check comes from (SALE-F19, ONLINE_ORDER-F08): whoever opens it says so, and it never changes after.

The till's checks come from the till; a customer's order sent from their phone at the table opens one online.
"""

import pytest
from pydantic import ValidationError

from apps.sale.models.orders import Order
from apps.sale.tests.conftest import HUB_DB, run

pytestmark = HUB_DB


def test_a_check_opened_without_saying_comes_from_the_till():
    opened = run("sale.order.open", {"label": "Table 4"})
    assert (opened.source, Order.objects.get(pk=opened.id).source) == ("pos", "pos")


def test_a_check_an_online_order_opens_says_so_and_keeps_saying_it():
    opened = run("sale.order.open", {"label": "Table 4", "source": "online"})
    run("sale.order.set_label", {"order_id": str(opened.id), "label": "Table 9"})
    assert opened.source == "online"
    assert run("sale.order.get", {"order_id": str(opened.id)}).source == "online"


@pytest.mark.parametrize("source", ["counter", "phone"])
def test_only_the_till_or_an_online_order_opens_a_check(source):
    with pytest.raises(ValidationError, match="source"):
        run("sale.order.open", {"source": source})
    assert not Order.objects.exists()
