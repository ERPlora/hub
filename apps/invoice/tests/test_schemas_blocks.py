"""The free blocks as a document keeps them and the rows a table accepts, before any database: one mark of the table
at most, a block with its text, an item with its figures and a table with at least one item."""

import pytest
from ninja import Schema
from pydantic import ValidationError

from apps.invoice.schemas.blocks import BlockIn, Blocks, stored_blocks, with_an_item
from apps.invoice.schemas.invoices import InvoiceCreateIn
from apps.invoice.schemas.quotes import QuoteConvertIn, QuoteCreateIn, QuoteLineIn, QuoteUpdateIn

TEXT = {"kind": "text", "title": "Not included", "body": "Hosting"}
ANNEX = {"kind": "annex", "title": "", "body": "Plans"}
MARK = {"kind": "lines"}


class Document(Schema):
    blocks: Blocks = []
    lines: with_an_item(QuoteLineIn) = [{"description": "Hours", "quantity": "1", "unit_price": 100, "tax_rate": "21"}]


def kept(*blocks) -> list[dict]:
    return stored_blocks(Document.model_validate({"blocks": list(blocks)}).blocks)


def test_the_mark_stays_where_it_was_sent_and_goes_first_when_it_was_not():
    assert kept(TEXT, MARK, ANNEX) == [TEXT, MARK, ANNEX]
    assert kept(TEXT, ANNEX) == [MARK, TEXT, ANNEX]


def test_without_a_free_block_nothing_is_kept():
    assert kept() == kept(MARK) == []


def test_the_mark_keeps_no_title_nor_text():
    assert kept({**MARK, "title": "Lines", "body": "ignored"}, TEXT) == [MARK, TEXT]


def test_two_marks_are_refused_on_the_list():
    with pytest.raises(ValidationError) as error:
        kept(MARK, TEXT, MARK)
    assert [item["loc"] for item in error.value.errors()] == [("blocks",)]


def test_a_block_without_text_is_refused_on_its_body_and_its_title_may_be_empty():
    with pytest.raises(ValidationError) as error:
        BlockIn.model_validate({"kind": "text", "title": "Objective", "body": "  "})
    assert [item["loc"] for item in error.value.errors()] == [("body",)]
    assert BlockIn.model_validate(ANNEX).title == ""


def test_a_table_needs_an_item_and_an_item_its_figures():
    with pytest.raises(ValidationError) as error:
        Document.model_validate({"lines": [{"kind": "section", "description": "Shop"}]})
    assert [item["loc"] for item in error.value.errors()] == [("lines",)]
    with pytest.raises(ValidationError) as error:
        QuoteLineIn.model_validate({"description": "Hours", "quantity": "1", "unit_price": 100})
    assert [item["loc"] for item in error.value.errors()] == [("tax_rate",)]
    assert QuoteLineIn.model_validate({"kind": "note", "description": "Mind it"}).quantity is None


@pytest.mark.parametrize("command", [QuoteCreateIn, QuoteUpdateIn, QuoteConvertIn, InvoiceCreateIn])
def test_a_table_past_its_100_rows_says_how_many_fit_and_how_many_there_are(command):
    item = {"description": "Hours", "quantity": "1", "unit_price": 100, "tax_rate": "21"}
    note = {"kind": "note", "description": "Mind it"}

    def refused_lines(rows: list[dict]) -> list[str]:
        with pytest.raises(ValidationError) as error:
            # An unknown date refuses the command in any case: only what is said of the rows is looked at.
            command.model_validate({"lines": rows, "date": "never", "issue_date": "never"})
        return [item["msg"] for item in error.value.errors() if item["loc"] == ("lines",)]

    assert refused_lines([item] * 99 + [note]) == []
    assert refused_lines([item] * 100 + [note]) == [
        "Value error, At most 100 rows fit, counting items, sections and notes, and there are 101."
    ]
