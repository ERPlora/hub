"""The table a voided check was at, as the answer of its void says it with the real Tables (SALE-F18, TABLE-F20). How each
state of the table is told to the assistant is in Tables' ``test_assistant_void_table.py``."""

from typing import get_args

import pytest
from live.context import system_context

from apps.sale.schemas.orders import TableStatusNow
from apps.sale.tests.conftest import HUB_DB, A, run
from apps.table.schemas.fields import ShownTableStatus


@pytest.fixture
def order(db) -> dict:
    """An empty check seated at table 4 of the terrace."""
    run("table.zone.create", {"name": "Terrace"}, system_context(A))
    run("table.table.create", {"zone": "Terrace", "number": "4"}, system_context(A))
    return {"order_id": str(run("table.session.open", {"table": "4"}).order_id)}


@HUB_DB
@pytest.mark.parametrize("void", ["sale.order.void", "sale.order.void_ordered"])
def test_a_check_somebody_already_voided_says_its_table_too(order, void):
    said = {"label": "4 (Terrace)", "status_now": "available", "open_checks": 0}
    assert run("sale.order.void", order).table.model_dump() == said
    again = run(void, order)
    assert (again.status, again.table.model_dump()) == ("voided", said)


@HUB_DB
def test_voiding_again_the_check_of_a_table_deleted_since_names_none(order):
    run("sale.order.void", order)
    run("table.table.delete", {"table": "4"})
    assert run("sale.order.void", order).table is None


def test_sales_takes_every_status_tables_paints():
    """Sales names the statuses of Tables, which it does not require: a new one there would refuse the void's answer."""
    assert get_args(TableStatusNow) == get_args(ShownTableStatus)
