"""A quote with sections, notes, free blocks and «for the attention of» (INVOICE-F36): made, changed and read with them, its money
only from its items, and converted into an invoice that carries them all, or the blocks chosen (INVOICE-F35)."""

import pytest
from live.errors import Conflict
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB, fields, run
from apps.invoice.tests.quoted import WORK, change, decide, make_quote, stored

pytestmark = HUB_DB

TAX_DATA = {"customer_tax_id": "B12345674", "customer_address": "Calle Luna 3"}
MIGRATION = {"kind": "section", "description": "Migration of the shop"}
HOURS = {"description": "Hours of work", "quantity": "10", "unit_price": 4500, "tax_rate": "21"}
BY_THE_HOUR = {"kind": "note", "description": "Billed by the hour."}
UPKEEP = {"kind": "section", "description": "Upkeep"}
MONTHS = {"description": "Months of upkeep", "quantity": "2", "unit_price": 3000, "tax_rate": "21"}
ROWS = [MIGRATION, HOURS, BY_THE_HOUR, UPKEEP, MONTHS]
SCOPE = {"kind": "text", "title": "Scope", "body": "What is moved:\n- Products\n- Customers"}
NOT_INCLUDED = {"kind": "text", "title": "Not included", "body": "Hosting."}
ANNEX = {"kind": "annex", "title": "Annex I", "body": "The plan, week by week."}
LINES = {"kind": "lines", "title": "", "body": ""}


def rows(answer) -> list[tuple]:
    return [(line.kind, line.description, line.base_amount, line.subtotal) for line in answer.lines]


def blocks(answer) -> list[tuple]:
    return [(block.position, block.kind, block.title) for block in answer.blocks]


def refused_fields(**data) -> set[str]:
    with pytest.raises(ValidationError) as error:
        make_quote(**data)
    return fields(error.value)


def message(**data) -> str:
    with pytest.raises(ValidationError) as error:
        make_quote(**data)
    [item] = error.value.errors()
    return item["msg"]


def test_a_quote_keeps_its_sections_and_notes_in_order_and_each_section_closes_with_its_subtotal():
    quote = make_quote(lines=ROWS)
    assert rows(quote) == [
        ("section", "Migration of the shop", 0, 45000),
        ("item", "Hours of work", 45000, None),
        ("note", "Billed by the hour.", 0, None),
        ("section", "Upkeep", 0, 6000),
        ("item", "Months of upkeep", 6000, None),
    ]
    assert [line.position for line in quote.lines] == [1, 2, 3, 4, 5]
    assert (quote.base_amount, quote.tax_amount, quote.total_amount) == (51000, 10710, 61710)
    section = quote.lines[0]
    assert (section.quantity, section.unit_price, section.tax_rate, section.total_amount) == (0, 0, 0, 0)


def test_the_items_before_the_first_section_belong_to_no_section():
    quote = make_quote(lines=[WORK, MIGRATION, HOURS])
    assert rows(quote) == [
        ("item", "Hours of work", 80000, None),
        ("section", "Migration of the shop", 0, 45000),
        ("item", "Hours of work", 45000, None),
    ]


def test_a_quote_keeps_its_blocks_in_order_and_its_attention():
    quote = make_quote(lines=ROWS, blocks=[SCOPE, LINES, NOT_INCLUDED, ANNEX], attention="Technical director")
    assert blocks(quote) == [(1, "text", "Scope"), (2, "lines", ""), (3, "text", "Not included"), (4, "annex", "Annex I")]
    assert quote.blocks[0].body == "What is moved:\n- Products\n- Customers"
    assert quote.attention == "Technical director"
    again = run("invoice.quote.get", {"number": quote.number})
    assert (again.blocks, again.attention, again.lines) == (quote.blocks, quote.attention, quote.lines)


def test_a_quote_without_blocks_is_only_its_table_and_one_without_the_lines_mark_starts_with_it():
    assert make_quote().blocks == []
    assert make_quote().attention == ""
    assert blocks(make_quote(blocks=[NOT_INCLUDED, ANNEX])) == [
        (1, "lines", ""),
        (2, "text", "Not included"),
        (3, "annex", "Annex I"),
    ]


def test_a_quote_of_today_reads_as_items_only():
    quote = make_quote()
    assert rows(quote) == [("item", "Hours of work", 80000, None)]


def test_changing_the_lines_the_blocks_and_the_attention_says_which_changed():
    quote = make_quote()
    changed = change(quote, lines=ROWS, blocks=[SCOPE], attention="Technical director")
    assert rows(changed)[0] == ("section", "Migration of the shop", 0, 45000)
    assert blocks(changed) == [(1, "lines", ""), (2, "text", "Scope")]
    assert changed.attention == "Technical director"
    event = OutboxEvent.objects.filter(name="invoice.quote.updated").latest("created_at")
    assert event.payload["fields"] == ["attention", "blocks", "lines"]


def test_a_row_that_only_changes_its_kind_is_a_change_and_what_is_not_sent_stays():
    quote = make_quote(lines=[MIGRATION, HOURS], blocks=[SCOPE], attention="Technical director")
    noted = change(quote, lines=[{**MIGRATION, "kind": "note"}, HOURS])
    assert rows(noted)[0] == ("note", "Migration of the shop", 0, None)
    assert blocks(noted) == [(1, "lines", ""), (2, "text", "Scope")]
    assert noted.attention == "Technical director"


def test_empty_blocks_and_an_empty_attention_take_them_off():
    quote = make_quote(blocks=[SCOPE], attention="Technical director")
    cleared = change(quote, blocks=[], attention="")
    assert (cleared.blocks, cleared.attention) == ([], "")


def test_a_section_or_a_note_carries_only_its_text():
    assert refused_fields(lines=[{**MIGRATION, "quantity": "1"}, HOURS]) == {"lines.0.quantity"}
    assert refused_fields(lines=[HOURS, {**BY_THE_HOUR, "unit_price": 100}]) == {"lines.1.unit_price"}
    assert refused_fields(lines=[HOURS, {**BY_THE_HOUR, "tax_rate": "21"}]) == {"lines.1.tax_rate"}


def test_an_empty_section_note_or_block_and_a_quote_without_items_say_what_is_missing():
    assert message(lines=[{**MIGRATION, "description": " "}, HOURS]) == "Write the section's title."
    assert message(lines=[HOURS, {**BY_THE_HOUR, "description": ""}]) == "Write the note's text."
    assert message(blocks=[{**SCOPE, "body": " "}]) == "Write the block's text."
    assert message(lines=[MIGRATION, BY_THE_HOUR]) == "Add at least one item."
    assert refused_fields(lines=[MIGRATION, BY_THE_HOUR]) == {"lines"}
    assert refused_fields(blocks=[{**SCOPE, "body": ""}]) == {"blocks.0.body"}


def test_an_item_still_needs_its_quantity_price_and_rate():
    assert refused_fields(lines=[{"description": "Hours of work"}]) == {
        "lines.0.quantity",
        "lines.0.unit_price",
        "lines.0.tax_rate",
    }
    assert refused_fields(lines=[{**WORK, "description": ""}]) == {"lines.0.description"}


def test_the_lines_and_totals_go_in_one_place_only():
    assert refused_fields(blocks=[LINES, SCOPE, LINES]) == {"blocks"}


def test_a_pending_quote_only_changes_while_pending():
    quote = make_quote()
    decide("accept", quote)
    with pytest.raises(Conflict):
        change(quote, blocks=[SCOPE])
    assert stored(quote).blocks == []


def accepted(**more):
    quote = make_quote(**more)
    decide("accept", quote)
    return quote


@pytest.mark.usefixtures("issuer")
def test_converting_carries_the_sections_notes_blocks_attention_and_footer_note_into_the_invoice():
    quote = accepted(
        lines=ROWS, blocks=[SCOPE, LINES, ANNEX], attention="Technical director", notes="Thank you."
    )
    run("invoice.quote.convert", {"number": quote.number, **TAX_DATA})
    invoice = run("invoice.invoice.get", {"invoice_id": str(Invoice.objects.get().id)})
    assert rows(invoice) == rows(quote)
    assert blocks(invoice) == blocks(quote)
    assert (invoice.attention, invoice.notes) == ("Technical director", "Thank you.")
    assert (invoice.base_amount, invoice.total_amount) == (quote.base_amount, quote.total_amount)


@pytest.mark.usefixtures("issuer")
def test_converting_carries_only_the_blocks_chosen_and_the_table_always():
    quote = accepted(lines=ROWS, blocks=[SCOPE, LINES, NOT_INCLUDED, ANNEX])
    run("invoice.quote.convert", {"number": quote.number, **TAX_DATA, "blocks": [1, 4]})
    invoice = run("invoice.invoice.get", {"invoice_id": str(Invoice.objects.get().id)})
    assert blocks(invoice) == [(1, "text", "Scope"), (2, "lines", ""), (3, "annex", "Annex I")]


@pytest.mark.usefixtures("issuer")
def test_converting_without_any_block_leaves_only_the_table():
    quote = accepted(lines=ROWS, blocks=[SCOPE, LINES, ANNEX])
    run("invoice.quote.convert", {"number": quote.number, **TAX_DATA, "blocks": []})
    assert Invoice.objects.get().blocks == []


@pytest.mark.usefixtures("issuer")
def test_a_block_the_quote_does_not_have_is_refused_and_nothing_is_issued():
    quote = accepted(blocks=[SCOPE])
    with pytest.raises(Conflict) as error:
        run("invoice.quote.convert", {"number": quote.number, **TAX_DATA, "blocks": [5]})
    assert error.value.code == "invoice.quote_block_not_found"
    assert set(error.value.fields) == {"blocks"}
    assert not Invoice.objects.exists()
    assert stored(quote).status == "accepted"
