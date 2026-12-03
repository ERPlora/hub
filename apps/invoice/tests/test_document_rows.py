"""Sections, notes, free blocks and «attention of» on a quote and on a manual invoice (INVOICE-F36, INVOICE-F38,
INVOICE-F35): kept in their order, read back with each section's subtotal, and carried to the invoice of a quote. A
section or a note carries no money, so the totals are the items' alone."""

import pytest
from django.db import IntegrityError, transaction
from live.errors import Conflict
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.invoice.models import Invoice, QuoteLine
from apps.invoice.tests.conftest import HUB_DB, fields, run
from apps.invoice.tests.manual import manual
from apps.invoice.tests.quoted import WORK, change, decide, make_quote, stored

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]

SHOP = {"kind": "section", "description": "Shop migration"}
UPKEEP = {"kind": "section", "description": "Upkeep"}
HOSTING = {"kind": "note", "description": "Hosting is billed apart."}
HOURS = {"description": "Hours of upkeep", "quantity": "10", "unit_price": 4500, "tax_rate": "21"}
OBJECTIVE = {"kind": "text", "title": "Objective", "body": "A new shop.\nOn the same domain."}
EXCLUDED = {"kind": "text", "title": "Not included", "body": "- Hosting\n- Photos"}
ANNEX = {"kind": "annex", "title": "Annex", "body": "Plans of the shop."}
MARK = {"kind": "lines"}
TABLE = [SHOP, WORK, HOSTING, UPKEEP, HOURS]
BLOCKS = [OBJECTIVE, MARK, EXCLUDED, ANNEX]
TAX_DATA = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}


def kinds(document) -> list[tuple]:
    return [(line.kind, line.description, line.subtotal) for line in document.lines]


def blocks(document) -> list[dict]:
    return [block.model_dump(exclude_defaults=True) for block in document.blocks]


def test_a_quote_keeps_its_sections_notes_blocks_and_contact_in_their_order():
    quote = make_quote(lines=TABLE, blocks=BLOCKS, customer_contact="Technical director")
    assert kinds(quote) == [
        ("section", "Shop migration", 80000),
        ("item", "Hours of work", None),
        ("note", "Hosting is billed apart.", None),
        ("section", "Upkeep", 45000),
        ("item", "Hours of upkeep", None),
    ]
    assert [line.position for line in quote.lines] == [1, 2, 3, 4, 5]
    assert (blocks(quote), quote.customer_contact) == (BLOCKS, "Technical director")
    # 800 € + 450 € at 21 %: the sections and the note add nothing.
    assert (quote.base_amount, quote.tax_amount, quote.total_amount) == (125000, 26250, 151250)
    section = stored(quote).lines.get(position=1)
    assert (section.quantity, section.unit_price, section.tax_rate, section.total_amount) == (0, 0, 0, 0)


def test_the_figures_sent_on_a_section_are_not_kept():
    quote = make_quote(lines=[{**SHOP, "quantity": "3", "unit_price": 900, "tax_rate": "21"}, WORK])
    assert (quote.lines[0].quantity, quote.lines[0].base_amount, quote.total_amount) == (0, 0, 96800)


def test_a_section_or_a_note_can_never_be_kept_with_money():
    quote = stored(make_quote(lines=TABLE))
    with pytest.raises(IntegrityError), transaction.atomic():
        QuoteLine.objects.filter(quote=quote, position=1).update(base_amount=100, total_amount=100)


def test_without_blocks_there_is_only_the_table_and_no_contact():
    quote = make_quote()
    assert (quote.blocks, quote.customer_contact) == ([], "")
    assert kinds(quote) == [("item", "Hours of work", None)]


def test_blocks_without_the_mark_go_under_the_totals_and_the_mark_alone_is_no_block():
    assert blocks(make_quote(blocks=[EXCLUDED])) == [MARK, EXCLUDED]
    assert blocks(make_quote(blocks=[MARK])) == []


@pytest.mark.parametrize(
    ("data", "field"),
    [
        ({"lines": [SHOP, HOSTING]}, "lines"),
        ({"lines": [{"description": "Hours", "unit_price": 100, "tax_rate": "21"}]}, "lines.0.quantity"),
        ({"lines": [{"description": "Hours", "quantity": "1", "tax_rate": "21"}]}, "lines.0.unit_price"),
        ({"lines": [WORK, {"kind": "section", "description": " "}]}, "lines.1.description"),
        ({"blocks": [MARK, EXCLUDED, MARK]}, "blocks"),
        ({"blocks": [{"kind": "text", "title": "Objective", "body": ""}]}, "blocks.0.body"),
    ],
)
def test_a_table_without_items_an_incomplete_item_or_an_empty_block_is_refused(data, field):
    with pytest.raises(ValidationError) as error:
        make_quote(**data)
    assert field in fields(error.value)


def test_changing_a_quote_replaces_its_rows_blocks_and_contact_and_says_which_changed():
    quote = make_quote()
    changed = change(quote, lines=TABLE, blocks=[EXCLUDED], customer_contact="Ana")
    assert (len(changed.lines), blocks(changed), changed.customer_contact) == (5, [MARK, EXCLUDED], "Ana")
    assert changed.total_amount == 151250
    again = change(quote, lines=TABLE, blocks=[MARK, EXCLUDED], customer_contact="Ana")
    assert kinds(again) == kinds(changed)
    payloads = OutboxEvent.objects.filter(name="invoice.quote.updated").order_by("created_at")
    assert [event.payload["fields"] for event in payloads] == [["blocks", "customer_contact", "lines"]]
    assert change(quote, customer_contact="").customer_contact == ""


def test_a_manual_invoice_keeps_its_rows_blocks_and_contact_and_charges_only_its_items():
    plain = manual(lines=[WORK, HOURS])
    with_rows = manual(lines=TABLE, blocks=BLOCKS, customer_contact="Technical director")
    assert kinds(with_rows)[0] == ("section", "Shop migration", 80000)
    assert (blocks(with_rows), with_rows.customer_contact) == (BLOCKS, "Technical director")
    figures = ("base_amount", "tax_amount", "total_amount", "tax_breakdown")
    assert [getattr(with_rows, name) for name in figures] == [getattr(plain, name) for name in figures]
    assert Invoice.objects.get(pk=with_rows.id).description == "Hours of work, Hours of upkeep"


def test_a_manual_invoice_without_items_is_refused():
    with pytest.raises(ValidationError) as error:
        manual(lines=[SHOP])
    assert "lines" in fields(error.value)


def test_an_accepted_quote_carries_its_rows_contact_notes_and_every_block_to_its_invoice():
    quote = make_quote(lines=TABLE, blocks=BLOCKS, customer_contact="Ana", notes="Thank you.")
    decide("accept", quote)
    invoice = run("invoice.invoice.get", {"invoice_id": str(convert(quote).invoice.id)})
    assert kinds(invoice) == kinds(quote)
    assert (blocks(invoice), invoice.customer_contact, invoice.notes) == (BLOCKS, "Ana", "Thank you.")


def test_converting_carries_only_the_blocks_chosen_and_the_mark_of_the_lines():
    quote = make_quote(lines=TABLE, blocks=BLOCKS)
    decide("accept", quote)
    invoice = run("invoice.invoice.get", {"invoice_id": str(convert(quote, blocks=[2]).invoice.id)})
    assert blocks(invoice) == [MARK, EXCLUDED]


def test_converting_without_any_block_leaves_only_the_table():
    quote = make_quote(blocks=BLOCKS)
    decide("accept", quote)
    invoice = run("invoice.invoice.get", {"invoice_id": str(convert(quote, blocks=[]).invoice.id)})
    assert blocks(invoice) == []


@pytest.mark.parametrize("index", [1, 4])
def test_converting_with_a_block_the_quote_does_not_have_is_refused(index):
    quote = make_quote(blocks=BLOCKS)
    decide("accept", quote)
    with pytest.raises(Conflict) as error:
        convert(quote, blocks=[index])
    assert error.value.code == "invoice.quote_block_not_found"
    assert (stored(quote).status, Invoice.objects.count()) == ("accepted", 0)


def convert(quote, **more):
    return run("invoice.quote.convert", {"number": quote.number, **TAX_DATA, **more})

