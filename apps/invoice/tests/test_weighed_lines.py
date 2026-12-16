"""The document of a sale of something sold by weight (INVOICE-F02, F09, F17, F25): each line keeps the unit its
quantity is counted in, and the A4 writes the quantity with it and the price per that unit, as the till's check and the
ticket do: «0,25 kg» and «29,08 € / kg», never «0,25» and «29,08 €»."""

from decimal import Decimal
from typing import get_args

import pytest

from apps.inventory.models import Unit
from apps.invoice.line_kinds import LINE_UNITS
from apps.invoice.schemas.invoices import LineUnit
from apps.invoice.tests.a4_lines import printed_line
from apps.invoice.tests.conftest import HUB_DB, deliver, run
from apps.invoice.tests.refunded import refund
from apps.sale.models.sales import Sale

pytestmark = HUB_DB

RECIPIENT = {
    "customer_name": "Talleres Pérez SL",
    "customer_tax_id": "B12345674",
    "customer_address": "Calle Luna 3, Madrid",
}

#: 0.25 kg of prawns at 32.00 € a kilo, VAT included at 10 %: 8.00 € charged, 7.27 € without VAT, 29.08 € a kilo.
PRAWNS = {"product": "PRW", "quantity": "0.25"}


@pytest.fixture
def shelf(product):
    product("Prawns", "PRW", 3200, "restaurant.food", unit="kg")
    product("Shampoo", "SHA", 1210, "product.generic")


def charged(charge, key, lines, **more):
    sale = charge(key, lines, **more)
    return sale, deliver("sale.sale.completed").invoice


def test_a_line_sold_by_weight_keeps_its_unit_and_a_line_of_units_none(issuer, shelf, charge):
    _sale, invoice = charged(charge, "weighed-01", [PRAWNS, {"product": "SHA"}], document_type="invoice", **RECIPIENT)

    assert [(line.description, line.quantity, line.unit) for line in invoice.lines] == [
        ("Prawns", Decimal("0.250"), "kg"),
        ("Shampoo", Decimal("1.000"), ""),
    ]


@pytest.mark.parametrize(
    ("language", "prawns", "shampoo"),
    [
        ("es", ("0,25 kg", "29,08\xa0€ / kg"), ("1", "10,00\xa0€")),
        ("en", ("0.25 kg", "€29.08 / kg"), ("1", "€10.00")),
    ],
)
def test_its_a4_writes_the_quantity_with_its_unit_and_the_price_per_that_unit(
    issuer, shelf, charge, language, prawns, shampoo
):
    _sale, invoice = charged(charge, "weighed-02", [PRAWNS, {"product": "SHA"}], document_type="invoice", **RECIPIENT)

    assert printed_line(invoice, "Prawns", language) == prawns
    assert printed_line(invoice, "Shampoo", language) == shampoo


def test_the_full_invoice_that_replaces_a_ticket_keeps_the_unit(issuer, shelf, charge):
    _sale, ticket = charged(charge, "weighed-03", [PRAWNS])

    full = run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT}).invoice

    assert [(line.quantity, line.unit) for line in full.lines] == [(Decimal("0.250"), "kg")]
    assert printed_line(full, "Prawns", "es") == ("0,25 kg", "29,08\xa0€ / kg")


def test_refunding_the_whole_sale_rectifies_each_line_with_its_unit(issuer, shelf, charge):
    sale, _ticket = charged(charge, "weighed-04", [PRAWNS])

    rect = refund(sale, sale.total).invoice

    assert [(line.quantity, line.unit) for line in rect.lines] == [(Decimal("-0.250"), "kg")]
    assert printed_line(rect, "Prawns", "es") == ("-0,25 kg", "29,08\xa0€ / kg")


def test_a_line_issued_by_hand_is_counted_in_a_unit_of_inventory_or_in_units():
    assert set(get_args(LineUnit)) == {"", *Unit.values} - {Unit.UNIT}
    assert {code: str(label) for code, label in LINE_UNITS} == {
        code: str(label) for code, label in Unit.choices if code != Unit.UNIT
    }


def test_an_invoice_issued_by_hand_keeps_the_unit_each_line_is_counted_in(issuer):
    lines = [
        {"description": "Pork loin", "quantity": "10.35", "unit": "kg", "unit_price": 810, "tax_rate": "10"},
        {"description": "Lager case", "quantity": "2", "unit_price": 1596, "tax_rate": "21"},
    ]

    invoice = run("invoice.invoice.create", {**RECIPIENT, "lines": lines})

    assert [(line.quantity, line.unit) for line in invoice.lines] == [(Decimal("10.350"), "kg"), (Decimal("2.000"), "")]
    assert printed_line(invoice, "Pork loin", "es") == ("10,35 kg", "8,10\xa0€ / kg")
    assert printed_line(invoice, "Lager case", "es") == ("2", "15,96\xa0€")


def prawns_given_back(charge, key: str):
    """The rectifying invoice of the prawns given back of a sale of prawns and shampoo."""
    sale, _ticket = charged(charge, key, [PRAWNS, {"product": "SHA"}])
    prawns = Sale.objects.get(pk=sale.id).lines.get(name="Prawns")
    return refund(sale, 800, lines=[{"line_id": str(prawns.id), "quantity": "0.25"}]).invoice


def test_the_rectification_of_what_came_back_says_how_much_of_it_in_its_unit(issuer, shelf, charge):
    rect = prawns_given_back(charge, "weighed-05")

    assert [(line.description, line.quantity, line.unit) for line in rect.lines] == [
        ("0.25 kg × Prawns", Decimal("-1.000"), "")
    ]


@pytest.mark.parametrize(("language", "returned"), [("es", "0,25 kg × Prawns"), ("en", "0.25 kg × Prawns")])
def test_its_a4_writes_how_much_came_back_as_the_page_language_writes_a_quantity(
    issuer, shelf, charge, language, returned
):
    rect = prawns_given_back(charge, "weighed-06")

    assert printed_line(rect, returned, language)[0] == "-1"
