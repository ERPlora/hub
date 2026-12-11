"""The tables with an order from their QR that waits, which Tables paints Occupied (TABLE-F09, ONLINE_ORDER-F05). Tables
does not require Online orders: it asks it by the name of its operation, as the business (the same answer for whoever
reads the floor), and only while the app is on; with it off it asks nothing and the floor stays as Tables alone says.
"""

from types import SimpleNamespace

import pytest

from apps.table.queries import waiting_orders

from .conftest import HUB_DB, A, make_table, run

pytestmark = HUB_DB


@pytest.fixture
def asked(monkeypatch):
    """Online orders on, its answer naming the tables in the list it returns; each call, recorded in ``calls``."""
    calls, waiting = [], []

    def call(ctx, name, data):
        calls.append((name, ctx.actor, dict(data)))
        return SimpleNamespace(table_ids=list(waiting))

    monkeypatch.setattr(waiting_orders, "call", call)
    monkeypatch.setattr(waiting_orders, "active_apps", lambda scope: frozenset({"table", "online_order"}))
    return SimpleNamespace(calls=calls, waiting=waiting)


def status_of(table) -> str:
    return run("table.table.get", {"id": str(table.id)}).status


def test_a_table_whose_order_waits_is_occupied_as_online_orders_says_it_as_the_business(asked):
    table, other = make_table("4"), make_table("5")
    asked.waiting.append(table.id)
    assert (status_of(table), status_of(other)) == ("occupied", "available")
    assert asked.calls[0] == ("online_order.order.waiting_tables", "system", {})


def test_with_online_orders_off_it_asks_nothing_and_the_floor_is_tables_alone(monkeypatch):
    def refuse(*args, **kwargs):
        raise AssertionError("Online orders is off: nothing is asked of it")

    monkeypatch.setattr(waiting_orders, "call", refuse)
    monkeypatch.setattr(waiting_orders, "active_apps", lambda scope: frozenset({"table"}))
    table = make_table("4")
    assert waiting_orders.waiting_tables(A) == frozenset()
    assert status_of(table) == "available"
    assert [row.status for row in run("table.table.list", {}).rows] == ["available"]
