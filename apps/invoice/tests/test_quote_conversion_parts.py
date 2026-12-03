"""Invoicing a quote in parts (INVOICE-F35): the sheet sends the invoice as it was written, each item that comes from one
of the quote's naming it; the quote counts what each of its items took, stays partially invoiced while something is
left and is invoiced once nothing is. Converting it again without rows brings only what is left."""

from decimal import Decimal

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.quoted import WORK, change, decide, make_quote, stored

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]

TAX_DATA = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}
MATERIALS = {"description": "Materials", "quantity": "2.5", "unit_price": 1999, "tax_rate": "10"}
ROWS = [
    {"kind": "section", "description": "Labour"},
    WORK,
    {"kind": "note", "description": "Done on site"},
    {"kind": "section", "description": "Supplies"},
    MATERIALS,
]


def accepted(**more):
    quote = make_quote(lines=ROWS, notes="Prices valid for 30 days.", customer_contact="Ana Lema", **more)
    decide("accept", quote)
    return quote


def ids(quote) -> list:
    return [line.id for line in run("invoice.quote.get", {"number": quote.number}).lines]


def convert(quote, **more):
    return run("invoice.quote.convert", {"number": quote.number, **TAX_DATA, **more})


def taken(quote) -> list[Decimal]:
    return [line.invoiced_quantity for line in run("invoice.quote.get", {"number": quote.number}).lines]


def rows_of(link) -> list[tuple]:
    lines = Invoice.objects.get(pk=link.id).lines.order_by("position")
    return [(line.kind, line.description, line.quantity) for line in lines]


def phase_one(quote) -> dict:
    """Eight of the twenty hours, retitled and without the supplies, the footnote, the contact or the blocks."""
    work = ids(quote)[1]
    hours = {**WORK, "description": "Hours of work, phase 1", "quantity": "8", "quote_line_id": str(work)}
    return {"lines": [{"kind": "section", "description": "Labour, phase 1"}, hours]}


def test_the_invoice_says_what_the_sheet_wrote_and_the_quote_counts_what_each_item_took():
    quote = accepted()
    out = convert(quote, **phase_one(quote), notes="", customer_contact="", blocks=[])
    [link] = out.invoices
    invoice = Invoice.objects.get(pk=link.id)
    assert rows_of(link) == [
        ("section", "Labour, phase 1", Decimal("0")),
        ("item", "Hours of work, phase 1", Decimal("8")),
    ]
    assert (invoice.notes, invoice.customer_contact, invoice.blocks, invoice.base_amount) == ("", "", [], 8 * 4000)
    assert (out.status, taken(quote)) == ("partially_invoiced", [0, 8, 0, 0, 0])


def test_converting_again_without_rows_brings_only_what_is_left_and_leaves_the_quote_invoiced():
    quote = accepted()
    first = convert(quote, **phase_one(quote)).invoices[0]
    out = convert(quote)
    assert [link.number for link in out.invoices] == [first.number, Invoice.objects.latest("issued_at").number]
    assert rows_of(out.invoices[1]) == [
        ("section", "Labour", Decimal("0")),
        ("item", "Hours of work", Decimal("12")),
        ("note", "Done on site", Decimal("0")),
        ("section", "Supplies", Decimal("0")),
        ("item", "Materials", Decimal("2.5")),
    ]
    assert (out.status, taken(quote)) == ("invoiced", [0, 20, 0, 0, Decimal("2.5")])
    invoiced = OutboxEvent.objects.filter(name="invoice.quote.invoiced").order_by("created_at")
    assert [event.payload["invoice_number"] for event in invoiced] == [link.number for link in out.invoices]


def test_the_quote_is_invoiced_once_every_item_is_taken_even_beyond_its_quantity():
    quote = accepted()
    _labour, work, _note, _supplies, materials = ids(quote)
    lines = [
        {**WORK, "quantity": "25", "quote_line_id": str(work)},
        {**MATERIALS, "quote_line_id": str(materials)},
    ]
    out = convert(quote, lines=lines)
    assert (out.status, taken(quote)) == ("invoiced", [0, 25, 0, 0, Decimal("2.5")])
    with pytest.raises(Conflict) as error:
        convert(quote)
    assert error.value.code == "invoice.quote_not_accepted"


def test_a_row_written_on_the_sheet_counts_on_no_item():
    quote = accepted()
    out = convert(quote, lines=[{**WORK, "description": "Extra visit", "quantity": "1"}])
    assert (out.status, taken(quote), len(out.invoices)) == ("partially_invoiced", [0, 0, 0, 0, 0], 1)


@pytest.mark.parametrize("which", ["another quote's item", "a section of its own", "a note naming an item"])
def test_a_row_that_is_no_item_of_the_quote_is_refused_and_nothing_is_issued(which):
    quote = accepted()
    rows = {
        "another quote's item": {**WORK, "quote_line_id": str(ids(make_quote())[0])},
        "a section of its own": {**WORK, "quote_line_id": str(ids(quote)[0])},
        "a note naming an item": {"kind": "note", "description": "Hours", "quote_line_id": str(ids(quote)[1])},
    }
    with pytest.raises(Conflict) as error:
        convert(quote, lines=[rows[which], WORK])
    assert (error.value.code, list(error.value.fields)) == ("invoice.quote_row_unknown", ["lines.0.quote_line_id"])
    assert (Invoice.objects.count(), stored(quote).status, taken(quote)) == (0, "accepted", [0, 0, 0, 0, 0])


def test_a_quote_invoiced_in_part_is_listed_as_such_and_is_neither_changed_nor_answered():
    quote = accepted()
    convert(quote, **phase_one(quote))
    found = run("invoice.quote.list", {"status": "partially_invoiced"})
    assert [row.number for row in found.rows] == [quote.number]
    with pytest.raises(Conflict):
        change(quote, notes="Later")
    with pytest.raises(Conflict):
        decide("reject", quote)
    assert stored(quote).status == "partially_invoiced"
