"""Delivering and invoicing an order (SALES_ORDER-F06, F07): in one step, Invoicing issues the invoice (on credit with
its due date, or paid), the order is invoiced with it, and the delivery's event, with what it delivered, goes to the
outbox; the lines sold by weight go by their real kilos."""

import datetime as dt
from decimal import Decimal

import pytest
from django.utils import timezone
from live.errors import Conflict
from live.models import OutboxEvent

from apps.invoice.tests.a4_lines import printed_line
from apps.sales_order.models import SalesOrder, SalesOrderLine

from .conftest import HUB_DB, ctx_for, customer, lines, prices_with_tax, product, run, take

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]


@pytest.fixture(autouse=True)
def thursday(monkeypatch):
    """Thursday 10 December 2026 at noon in Madrid."""
    monkeypatch.setattr(timezone, "now", lambda: dt.datetime(2026, 12, 10, 11, 0, tzinfo=dt.UTC))


def deliver(**data):
    return run("sales_order.order.deliver", data)


def invoice_of(order):
    return run("invoice.invoice.get", {"invoice_id": str(order.invoice_id)})


def delivered_events() -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name="sales_order.order.delivered")]


def loin_weighed_and_delivered(shop):
    """An order of 10 cases of beer and 2 boxes of pork loin, the loin weighed at 10.35 kg, delivered on credit."""
    order = take(shop.plaza, (shop.beer, 10), (shop.loin, 2))
    weights = [{"product_id": str(shop.loin.id), "kilos": "10.35"}]
    return order, deliver(number=order.number, payment="credit", weights=weights)


def test_a_pending_order_delivered_on_credit_leaves_its_invoice_unpaid_with_its_due_date(shop):
    order = take(shop.plaza, (shop.beer, 10), (shop.water, 6, "5"))

    done = deliver(number=order.number, payment="credit", days=30)

    assert (done.status, done.payment, done.due_date, done.invoice_number) == (
        "invoiced",
        "credit",
        dt.date(2027, 1, 9),
        invoice_of(done).number,
    )
    invoice = invoice_of(done)
    assert (invoice.customer_id, invoice.status, invoice.due_date, invoice.total_amount) == (
        shop.plaza.id,
        "issued",
        dt.date(2027, 1, 9),
        done.total_amount,
    )
    # One line per line of the order, by its boxes at its price with its discount.
    assert [(line.description, line.quantity, line.unit_price) for line in invoice.lines] == [
        ("Cerveza rubia caja 24 × 33 cl", Decimal("10.000"), 1596),
        ("Agua mineral caja 24 × 50 cl", Decimal("6.000"), 656),
    ]
    assert (done.base_amount, done.tax_amount, done.total_amount) == (19896, 3746, 23642)


def test_the_percent_of_a_rule_is_kept_as_written_and_the_invoice_adds_up_to_the_order(shop):
    # The shelf price carries its VAT: 5 % of the 87,10 € of five boxes is 4,355 €.
    prices_with_tax(True)
    cola = product("Refresco de limón caja 24 × 33 cl", "REF-02", 1742)
    rule = {"code": "VOL", "name": "Limón por volumen", "rule_type": "percent", "percent": "5", "min_quantity": "5"}
    run("pricing.rule.create", {"applies_to": "product", "product": "REF-02", **rule})

    order = take(shop.arcos, (cola, 5))
    assert [(line.unit_price, line.discount, line.rule, line.amount) for line in order.lines] == [
        (1440, Decimal("5.00"), "Limón por volumen", 6840)
    ]
    done = deliver(number=order.number, payment="credit")

    invoice = invoice_of(done)
    assert [(line.quantity, line.unit_price) for line in invoice.lines] == [(Decimal("5.000"), 1368)]
    assert (order.total_amount, done.total_amount, invoice.total_amount) == (8276, 8276, 8276)


def test_an_order_taken_with_another_percent_keeps_it_until_it_is_changed(shop):
    run("pricing.rule.create", {"code": "VOL", "name": "Por volumen", "rule_type": "percent", "percent": "5", "min_quantity": "5"})
    kept, changed = (take(shop.arcos, (shop.cola, 5)) for _ in range(2))
    SalesOrderLine.objects.update(discount=Decimal("5.01"))

    again = run("sales_order.order.update", {"id": str(changed.id), "lines": lines((shop.cola, 5))})
    done = deliver(number=kept.number, payment="credit")

    assert [line.discount for line in again.lines] == [Decimal("5.00")]
    assert [line.discount for line in done.lines] == [Decimal("5.01")]
    assert invoice_of(done).total_amount == done.total_amount == kept.total_amount


@pytest.mark.parametrize("payment", ["cash", "transfer"])
def test_paid_on_the_spot_its_invoice_is_paid_and_has_no_due_date(shop, payment):
    order = take(shop.arcos, (shop.beer, 1))

    done = deliver(id=str(order.id), payment=payment)

    invoice = invoice_of(done)
    assert (done.payment, done.due_date, invoice.status, invoice.due_date) == (payment, None, "paid", None)


def test_paid_in_cash_the_invoice_says_so(shop):
    done = deliver(id=str(take(shop.arcos, (shop.beer, 1)).id), payment="cash")
    assert invoice_of(done).payment_method == "Cash"


def test_the_delivery_s_event_says_what_it_delivered_in_the_unit_of_each_product(shop):
    order, done = loin_weighed_and_delivered(shop)

    [event] = delivered_events()
    assert event == {
        "id": str(order.id),
        "number": order.number,
        "invoice_id": str(done.invoice_id),
        "invoice_number": done.invoice_number,
        "customer_id": str(shop.plaza.id),
        "total": done.total_amount,
        "lines": [
            {"product_id": str(shop.beer.id), "quantity": "10"},
            {"product_id": str(shop.loin.id), "quantity": "10.350"},
        ],
    }


def test_a_line_sold_by_weight_is_invoiced_by_its_real_kilos_and_the_total_is_exact(shop):
    order = take(shop.arcos, (shop.loin, 2))
    assert order.estimated

    done = deliver(number=order.number, payment="cash", weights=[{"product_id": str(shop.loin.id), "kilos": "10.35"}])

    [line] = done.lines
    assert (line.kilos, line.amount, done.estimated, done.to_weigh) == (Decimal("10.350"), 8384, False, 0)
    [invoiced] = invoice_of(done).lines
    assert (invoiced.quantity, invoiced.unit_price) == (Decimal("10.350"), 810)


def test_the_invoice_says_the_kilos_of_a_line_sold_by_weight_and_its_price_per_kilo(shop):
    _order, done = loin_weighed_and_delivered(shop)

    invoice = invoice_of(done)
    assert [(line.quantity, line.unit) for line in invoice.lines] == [(Decimal("10.000"), ""), (Decimal("10.350"), "kg")]
    assert printed_line(invoice, "Lomo de cerdo caja", "es") == ("10,35 kg", "8,10\xa0€ / kg")
    assert printed_line(invoice, "Cerveza rubia caja 24 × 33 cl", "es") == ("10", "15,96\xa0€")



def test_a_product_priced_for_a_hundred_units_is_invoiced_by_the_hundred_as_the_order_says(shop):
    # Invoicing's own catalog names such an item «Tornillo (100 ud)» and counts it by the hundred, at its price.
    screws = product("Tornillo", "TOR-01", 350, unit="ud", price_quantity="100", pricing_unit="ud")
    order = take(shop.arcos, (screws, 250), (shop.beer, 2))

    done = deliver(number=order.number, payment="cash")

    invoice = invoice_of(done)
    assert [(line.description, line.quantity, line.unit_price, line.base_amount) for line in invoice.lines] == [
        ("Tornillo (100 ud)", Decimal("2.500"), 350, 875),
        ("Cerveza rubia caja 24 × 33 cl", Decimal("2.000"), 1680, 3360),
    ]
    assert (done.base_amount, [line.amount for line in done.lines]) == (order.base_amount, [875, 3360])

def test_a_line_sold_by_weight_without_its_kilos_keeps_the_invoice_waiting(shop):
    order = take(shop.arcos, (shop.loin, 2), (shop.beer, 1))

    with pytest.raises(Conflict) as refused:
        deliver(number=order.number, payment="cash")

    assert (refused.value.code, list(refused.value.fields)) == ("sales_order.unweighed", [f"weights.{shop.loin.id}"])
    assert "1 line" in refused.value.message
    assert SalesOrder.objects.get().status == "pending"
    assert delivered_events() == []


def test_an_order_on_screen_is_saved_and_invoiced_in_the_same_step(shop):
    done = deliver(customer_id=str(shop.arcos.id), lines=lines((shop.beer, 2)), payment="transfer", note="Puerta trasera")

    assert (done.number, done.status, done.note, done.customer_name) == ("P-2026-0001", "invoiced", "Puerta trasera", "Bar Los Arcos")
    names = list(OutboxEvent.objects.filter(name__startswith="sales_order.").order_by("created_at", "id").values_list("name", flat=True))
    assert names == ["sales_order.order.created", "sales_order.order.delivered"]


def test_a_pending_order_changed_on_screen_is_saved_and_invoiced_in_the_same_step(shop):
    order = take(shop.plaza, (shop.beer, 10))

    done = deliver(id=str(order.id), lines=lines((shop.beer, 12)), payment="cash")

    assert ([line.boxes for line in done.lines], done.status) == ([12], "invoiced")


def test_what_invoicing_refuses_leaves_the_order_as_it_was(shop):
    bare = customer("Bar sin datos")
    order = take(bare, (shop.beer, 1))

    with pytest.raises(Conflict) as refused:
        deliver(number=order.number, payment="cash")
    assert "tax ID" in refused.value.message

    assert (SalesOrder.objects.get().status, SalesOrder.objects.get().invoice_id) == ("pending", None)
    assert delivered_events() == []


def test_an_order_already_invoiced_or_cancelled_is_not_delivered_again(shop):
    invoiced = take(shop.arcos, (shop.beer, 1))
    deliver(number=invoiced.number, payment="cash")
    cancelled = take(shop.arcos, (shop.beer, 1))
    run("sales_order.order.cancel", {"number": cancelled.number})

    for order in (invoiced, cancelled):
        with pytest.raises(Conflict) as refused:
            deliver(number=order.number, payment="cash")
        assert refused.value.code == "sales_order.order_not_pending"


def test_an_employee_delivers_and_invoices(shop):
    order = take(shop.arcos, (shop.beer, 1))
    done = run("sales_order.order.deliver", {"number": order.number, "payment": "cash"}, ctx_for("hub_employee"))
    assert done.status == "invoiced"


def test_the_invoice_of_an_order_delivered_in_january_is_numbered_in_the_default_series(shop, monkeypatch):
    run("invoice.series.create", {"code": "CONS", "invoice_type": "F1", "year": 2026, "is_default": True})
    order = take(shop.plaza, (shop.beer, 10))
    monkeypatch.setattr(timezone, "now", lambda: dt.datetime(2027, 1, 2, 11, 0, tzinfo=dt.UTC))

    assert deliver(number=order.number, payment="credit").invoice_number == "CONS-2027-000001"
