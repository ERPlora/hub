"""A manual invoice with sections, notes, free blocks and «for the attention of» (INVOICE-F38): issued and read with them, its money
only from its items, and its rectification and the full invoice that replaces its ticket carrying only its items."""

import pytest
from pydantic import ValidationError

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, fields, run
from apps.invoice.tests.manual import RECIPIENT, manual

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]

MIGRATION = {"kind": "section", "description": "Migration of the shop"}
HOURS = {"description": "Hours of work", "quantity": "10", "unit_price": 4500, "tax_rate": "21"}
BY_THE_HOUR = {"kind": "note", "description": "Billed by the hour."}
BOOK = {"description": "Training book", "quantity": "1", "unit_price": 2000, "tax_rate": "4"}
ROWS = [MIGRATION, HOURS, BY_THE_HOUR, BOOK]
SCOPE = {"kind": "text", "title": "Scope", "body": "Moving the shop."}
ANNEX = {"kind": "annex", "title": "Annex I", "body": "The plan."}


def rows(answer) -> list[tuple]:
    return [(line.position, line.kind, line.description, line.base_amount, line.subtotal) for line in answer.lines]


def test_a_manual_invoice_keeps_its_rows_blocks_and_attention_and_its_money_is_its_items():
    invoice = manual(lines=ROWS, blocks=[SCOPE, {"kind": "lines"}, ANNEX], attention="Technical director")
    assert rows(invoice) == [
        (1, "section", "Migration of the shop", 0, 47000),
        (2, "item", "Hours of work", 45000, None),
        (3, "note", "Billed by the hour.", 0, None),
        (4, "item", "Training book", 2000, None),
    ]
    assert (invoice.base_amount, invoice.tax_amount, invoice.total_amount) == (47000, 9530, 56530)
    assert invoice.description == "Hours of work, Training book"
    assert [(block.kind, block.title) for block in invoice.blocks] == [("text", "Scope"), ("lines", ""), ("annex", "Annex I")]
    assert invoice.attention == "Technical director"
    again = run("invoice.invoice.get", {"invoice_id": str(invoice.id)})
    assert (again.lines, again.blocks, again.attention) == (invoice.lines, invoice.blocks, "Technical director")


def test_a_section_or_a_note_has_no_tax_category_product_or_amount():
    with pytest.raises(ValidationError) as error:
        manual(lines=[{**MIGRATION, "tax_category_key": "product.generic", "product_id": None}, HOURS])
    assert fields(error.value) == {"lines.0.tax_category_key"}
    with pytest.raises(ValidationError) as error:
        manual(lines=[HOURS, {**BY_THE_HOUR, "quantity": "1"}])
    assert fields(error.value) == {"lines.1.quantity"}


def test_a_manual_invoice_without_items_is_refused():
    with pytest.raises(ValidationError) as error:
        manual(lines=[MIGRATION, BY_THE_HOUR])
    assert fields(error.value) == {"lines"}
    assert not Invoice.objects.exists()


def test_the_rectification_of_an_invoice_with_sections_carries_only_its_items():
    invoice = manual(lines=ROWS)
    rectification = run("invoice.invoice.rectify", {"invoice_id": str(invoice.id), "reason": "Wrong customer"}).invoice
    assert [(line.position, line.kind, line.description, line.base_amount) for line in rectification.lines] == [
        (1, "item", "Hours of work", -45000),
        (2, "item", "Training book", -2000),
    ]
    assert rectification.total_amount == -invoice.total_amount


def test_the_full_invoice_that_replaces_a_ticket_with_sections_carries_only_its_items():
    ticket = manual(series_code="TICKET", lines=ROWS, customer_name="", customer_tax_id="", customer_address="")
    replaced = run("invoice.invoice.substitute", {"invoice_id": str(ticket.id), **RECIPIENT}).invoice
    assert [(line.position, line.kind, line.description) for line in replaced.lines] == [
        (1, "item", "Hours of work"),
        (2, "item", "Training book"),
    ]
    assert replaced.tax_breakdown == ticket.tax_breakdown
