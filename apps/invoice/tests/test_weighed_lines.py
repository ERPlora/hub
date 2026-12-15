"""The document of a sale of something sold by weight (INVOICE-F02, F09, F17, F25): each line keeps the unit its
quantity is counted in, and the A4 writes the quantity with it and the price per that unit, as the till's check and the
ticket do: «0,25 kg» and «29,08 € / kg», never «0,25» and «29,08 €»."""

import re
from decimal import Decimal

import pytest

from apps.invoice.tests.conftest import HUB_DB, ctx_for, deliver, run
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


def refunded(sale, amount, lines=()):
    payment = Sale.objects.get(pk=sale.id).payments.get()
    run(
        "sale.sale.refund",
        {
            "sale_id": str(sale.id),
            "reason": "Broken",
            "allocations": [{"payment_id": str(payment.id), "amount": amount}],
            "lines": list(lines),
        },
    )
    return deliver("sale.sale.refunded").invoice


def printed_line(invoice, description: str, language: str) -> tuple[str, str]:
    """The quantity and the price the A4 of ``invoice`` writes on the line of ``description``, in ``language``."""
    page = run("invoice.invoice.page", {"invoice_id": str(invoice.id)}, ctx_for(language=language)).html
    row = re.search(rf"<tr[^>]*>\s*<td[^>]*>{description}</td>(.*?)</tr>", page, re.S)
    assert row is not None, f"no line {description!r} on the page"
    quantity, price = re.findall(r'<td class="num">(.*?)</td>', row.group(1))[:2]
    return quantity, price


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

    rect = refunded(sale, sale.total)

    assert [(line.quantity, line.unit) for line in rect.lines] == [(Decimal("-0.250"), "kg")]
    assert printed_line(rect, "Prawns", "es") == ("-0,25 kg", "29,08\xa0€ / kg")


def test_the_rectification_of_what_came_back_says_how_much_of_it_in_its_unit(issuer, shelf, charge):
    sale, _ticket = charged(charge, "weighed-05", [PRAWNS, {"product": "SHA"}])
    prawns = Sale.objects.get(pk=sale.id).lines.get(name="Prawns")

    rect = refunded(sale, 800, [{"line_id": str(prawns.id), "quantity": "0.25"}])

    assert [(line.description, line.quantity, line.unit) for line in rect.lines] == [
        ("0.25 kg × Prawns", Decimal("-1.000"), "")
    ]
