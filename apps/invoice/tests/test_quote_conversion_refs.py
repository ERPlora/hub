"""Converting a quote into an invoice carries the product, the service and the tax category of each item (INVOICE-F35,
INVOICE-F47), whole or in parts. A row of the invoice that invoices one of the quote's items and does not say them takes
them from that item; its category only while it keeps the item's rate, as a rate changed counts as typed by hand.

The category is what says how an item is taxed: an exempt item of the quote reaches its invoice and the invoice's
VeriFactu record exempt. The record is sealed in VeriFactu's testing environment and never sent: a record of the
production environment, or any connection out of the machine, fails the test."""

from decimal import Decimal

import pytest

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.quoted import decide, make_quote
from apps.invoice.tests.test_line_catalog_refs import bottles, physio, session, shampoo
from apps.verifactu.models.records import Record

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]
#: The fixtures taken from the tests of the references: the catalogue's shampoo and physiotherapy session.
__all__ = ["physio", "shampoo"]

TAX_DATA = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}
SECTION = {"kind": "section", "description": "Care"}
TESTING_QR = "https://prewww2.aeat.es/"


def accepted(*rows):
    quote = make_quote(lines=list(rows))
    decide("accept", quote)
    return quote


def convert(quote, **more):
    return run("invoice.quote.convert", {"number": quote.number, **TAX_DATA, **more})


def items_of(link) -> list[tuple]:
    lines = Invoice.objects.get(pk=link.id).lines.filter(kind="item").order_by("position")
    return list(lines.values_list("description", "product_id", "service_id", "tax_category_key", "tax_rate"))


def test_the_invoice_of_a_whole_quote_carries_the_product_service_and_category_of_each_item(shampoo, physio):
    quote = accepted(SECTION, bottles(shampoo), session(physio))
    [link] = convert(quote).invoices
    assert items_of(link) == [
        ("Shampoo", shampoo.id, None, "product.generic", Decimal("21")),
        ("Physio session", None, physio.id, "service.health", Decimal("0")),
    ]


def test_a_row_of_an_invoice_in_parts_takes_from_its_item_what_it_does_not_say(shampoo, physio):
    quote = accepted(bottles(shampoo), session(physio))
    one_bottle = {"description": "Shampoo", "quantity": "1", "unit_price": 1000, "tax_rate": "21", "quote_position": 1}
    retyped = {"description": "Physio session", "quantity": "1", "unit_price": 4000, "tax_rate": "10", "quote_position": 2}
    travel = {"description": "Travel", "quantity": "1", "unit_price": 500, "tax_rate": "21"}
    out = convert(quote, lines=[one_bottle, retyped, travel])
    assert out.status == "partially_invoiced"
    assert items_of(out.invoices[0]) == [
        ("Shampoo", shampoo.id, None, "product.generic", Decimal("21")),
        ("Physio session", None, physio.id, "", Decimal("10")),
        ("Travel", None, None, "", Decimal("21")),
    ]


def test_a_row_of_an_invoice_in_parts_keeps_what_it_says_of_its_item(shampoo, physio):
    quote = accepted(bottles(shampoo), session(physio))
    unlinked = {**bottles(shampoo), "quantity": "1", "product_id": None, "quote_position": 1}
    sent = {**session(physio), "tax_rate": "0", "quote_position": 2}
    out = convert(quote, lines=[unlinked, sent])
    assert items_of(out.invoices[0]) == [
        ("Shampoo", None, None, "product.generic", Decimal("21")),
        ("Physio session", None, physio.id, "service.health", Decimal("0")),
    ]


def test_an_exempt_item_of_the_quote_reaches_the_record_of_its_invoice_exempt_in_the_testing_environment(
    shampoo, physio
):
    quote = accepted(bottles(shampoo), session(physio))
    [link] = convert(quote).invoices
    invoice = run("invoice.invoice.get", {"invoice_id": str(link.id)})
    keys = {(entry.qualification, entry.exempt_reason, entry.rate): entry.base for entry in invoice.tax_breakdown}
    assert keys == {("subject", "", Decimal("21")): 2000, ("exempt", "E1", Decimal("0")): 4000}

    record = Record.objects.get(invoice_id=link.id)
    assert record.environment == "testing"
    assert record.qr_url.startswith(TESTING_QR)
    exempt = [entry for entry in record.tax_breakdown if entry["qualification"] == "exempt"]
    assert [(entry["exempt_reason"], entry["base"], entry["quota"]) for entry in exempt] == [("E1", 4000, 0)]
    assert record.xml.count("OperacionExenta>E1<") == 1
