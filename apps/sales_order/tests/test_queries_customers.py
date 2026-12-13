"""The customers an order is taken for (SALES_ORDER-F01): by name, each with their town, their last order and what
they still owe, with the overdue part apart; and the three with the most recent orders."""

import datetime as dt

import pytest
from django.utils import timezone
from live.context import OperationContext

from .conftest import HUB_DB, customer, ctx_for, run, take

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

DECEMBER = dt.datetime(2026, 12, 1, 11, 0, tzinfo=dt.UTC)


def rows(**asked) -> dict:
    return {row.name: row for row in run("sales_order.order.customers", asked).rows}


@pytest.fixture
def at(monkeypatch):
    def set_now(moment: dt.datetime) -> None:
        monkeypatch.setattr(timezone, "now", lambda: moment)

    return set_now


def test_each_customer_says_their_town_their_last_order_and_what_they_owe(shop, at):
    at(DECEMBER)
    late = take(shop.plaza, (shop.beer, 10))
    run("sales_order.order.deliver", {"number": late.number, "payment": "credit", "days": 15})
    open_ = take(shop.plaza, (shop.beer, 2))
    at(DECEMBER + dt.timedelta(days=20))

    found = rows()

    plaza, arcos = found["Bar La Plaza"], found["Bar Los Arcos"]
    assert (plaza.city, plaza.tax_id, plaza.last_order_at) == ("Valencia", "B46123451", open_.created_at)
    assert (plaza.owed, plaza.overdue, plaza.overdue_count) == (19312, 19312, 1)
    assert (arcos.last_order_at, arcos.owed, arcos.overdue, arcos.overdue_count) == (None, 0, 0, 0)


def test_a_cancelled_order_is_no_last_order(shop):
    order = take(shop.arcos, (shop.beer, 1))
    run("sales_order.order.cancel", {"id": str(order.id)})
    assert rows()["Bar Los Arcos"].last_order_at is None


def test_the_customers_are_found_by_name_or_tax_id(shop):
    assert list(rows(search="arcos")) == ["Bar Los Arcos"]
    assert list(rows(search="B46123451")) == ["Bar La Plaza"]


def test_the_recent_ones_are_the_three_with_the_newest_orders(shop):
    puerto = customer("Cervecería El Puerto")
    faro = customer("Taberna El Faro")
    for card in (shop.arcos, shop.plaza, puerto, shop.arcos, faro):
        take(card, (shop.beer, 1))

    recent = run("sales_order.order.customers", {}).recent

    assert [row.name for row in recent] == ["Taberna El Faro", "Bar Los Arcos", "Cervecería El Puerto"]
    # Each as the list shows it, so it is chosen with what the order's header says of it.
    assert (recent[1].city, recent[1].tax_id, recent[1].owed) == ("Torrent", "B46778890", 0)


def test_whoever_does_not_see_invoices_gets_the_customers_without_what_they_owe(shop):
    found = run("sales_order.order.customers", {}, ctx_for("hub_employee"))
    assert {row.owed for row in found.rows} == {0}

    seller = OperationContext(scope=ctx_for().scope, actor="rep", permissions=frozenset({"sales_order.view", "customer.view"}))
    assert {row.owed for row in run("sales_order.order.customers", {}, seller).rows} == {None}


def test_one_customer_is_read_by_their_id_to_change_or_repeat_one_of_their_orders(shop):
    found = run("sales_order.order.customers", {"customer_id": str(shop.arcos.id)})
    assert ([row.name for row in found.rows], found.total) == (["Bar Los Arcos"], 1)
