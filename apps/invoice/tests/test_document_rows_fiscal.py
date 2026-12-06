"""Nothing fiscal reads a section, a note, a free block or the «attention of» (INVOICE-F38): the same manual invoice
issued with them and without them has the same header, tax breakdown, items, registration record, XML and fingerprint,
and its rectification and the full invoice that replaces its ticket carry only its items.

Both are issued at the same instant as the first document of the business, each in a savepoint that is undone, so they
take the same number and chain from the same previous record: a single byte that differs is a section that leaked."""

import pytest
from live.operations import atomic

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.test_issuing_snapshot import LINE, RECIPIENT, RECORD, ROW, at_hour, picked
from apps.invoice.tests.test_issuing_snapshot import stamped_on_the_stopped_clock
from apps.verifactu.models.records import Record

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves", "stamped_on_the_stopped_clock")]
__all__ = ["stamped_on_the_stopped_clock"]

CONSULTING = {"description": "Consulting", "quantity": "3", "unit_price": 6000, "tax_rate": "21"}
BOOK = {"description": "Training book", "quantity": "1", "unit_price": 2000, "tax_rate": "4"}
SECTION = {"kind": "section", "description": "Training"}
NOTE = {"kind": "note", "description": "The book is sent by post."}
BLOCKS = [{"kind": "text", "title": "Objective", "body": "Two days."}, {"kind": "lines"}]
ITEM_FIGURES = tuple(name for name in LINE if name != "position")


def sealed(invoice: Invoice) -> dict:
    items = invoice.lines.filter(kind="item").order_by("position")
    return {
        "row": picked(invoice, ROW),
        "tax_breakdown": invoice.tax_breakdown,
        "items": [picked(line, ITEM_FIGURES) for line in items],
        "record": picked(Record.objects.get(invoice=invoice), RECORD),
    }


class Undone(Exception):
    """Leaves the savepoint of what was issued, with what it was."""


def issued_and_undone(lines, **more) -> dict:
    try:
        with atomic():
            answer = run("invoice.invoice.create", {**RECIPIENT, "lines": lines, **more})
            raise Undone(sealed(Invoice.objects.get(pk=answer.id)))
    except Undone as undone:
        return undone.args[0]


def test_sections_notes_blocks_and_contact_leave_the_invoice_and_its_record_byte_for_byte_the_same(at, settings):
    settings.APP_VERSION = "rows"
    at_hour(at, 10)
    plain = issued_and_undone([CONSULTING, BOOK])
    written = issued_and_undone([SECTION, CONSULTING, NOTE, BOOK], blocks=BLOCKS, customer_contact="Ana")
    assert plain["record"]["fingerprint"]
    assert written == plain


def test_a_rectification_of_an_invoice_with_sections_carries_only_its_items(at):
    at_hour(at, 10)
    original = run("invoice.invoice.create", {**RECIPIENT, "lines": [SECTION, CONSULTING, NOTE, BOOK]})
    out = run("invoice.invoice.rectify", {"number": original.number, "reason": "Wrong amount"})
    rectification = Invoice.objects.get(pk=out.invoice.id)
    rows = rectification.lines.order_by("position").values_list("kind", "description", "base_amount")
    assert list(rows) == [("item", "Consulting", -18000), ("item", "Training book", -2000)]


def test_the_full_invoice_that_replaces_a_ticket_with_sections_carries_only_its_items(at):
    at_hour(at, 10)
    ticket = run("invoice.invoice.create", {"series_code": "TICKET", "lines": [SECTION, BOOK]})
    out = run("invoice.invoice.substitute", {"number": ticket.number, **RECIPIENT})
    full = Invoice.objects.get(pk=out.invoice.id)
    assert list(full.lines.values_list("kind", "description")) == [("item", "Training book")]
    assert full.tax_breakdown == Invoice.objects.get(pk=ticket.id).tax_breakdown
