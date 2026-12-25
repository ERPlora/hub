"""Live queries of Sales orders: which events re-run which query. The catalog and the usual products are read once,
when the customer is chosen: they are no live query."""

from pathlib import Path

from live.live_registry import live_registry

from apps.sales_order import events

EVENTS_SOURCE = Path(events.__file__).read_text()
ORDERS = ["sales_order.order.created", "sales_order.order.updated", "sales_order.order.cancelled", "sales_order.order.delivered"]
CARDS = [
    "customer.customer.created",
    "customer.customer.updated",
    "customer.customer.deleted",
    "customer.customer.merged",
    "customer.customer.erased",
    "customer.customer.restored",
]
INVOICES = ["invoice.invoice.issued", "invoice.invoice.rectified", "invoice.invoice.paid"]


def app_queries():
    return {name: on for name, on in live_registry.subscribable.items() if name.startswith("sales_order.")}


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_each_query_and_its_events():
    assert app_queries() == {
        "sales_order.order.list": ORDERS,
        "sales_order.order.get": [*ORDERS[1:], "invoice.invoice.rectified", "invoice.invoice.paid"],
        "sales_order.order.customers": [*ORDERS, *CARDS, *INVOICES],
    }


def test_every_event_is_a_literal_of_events_py():
    for on in app_queries().values():
        for event in on:
            assert f'"{event}"' in EVENTS_SOURCE, event


def test_an_invoice_paid_re_runs_what_the_customers_owe():
    assert live_registry.affected(["invoice.invoice.paid"]) >= {"sales_order.order.customers"}
