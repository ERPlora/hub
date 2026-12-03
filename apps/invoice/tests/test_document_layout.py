"""How the rows and the blocks of a quote or an invoice are written and read: each item in its place with its figures,
each section or note with only its text, a section's subtotal, and the blocks numbered in their order."""

from types import SimpleNamespace

import pytest

from apps.invoice.document_layout import in_place, numbered, with_subtotals

TEXT_ONLY = {"quantity": 0, "unit_price": 0, "tax_rate": 0, "base_amount": 0, "tax_amount": 0, "total_amount": 0}


def row(kind: str, base: int = 0) -> dict:
    return {"kind": kind, "base_amount": base}


def test_a_section_adds_the_bases_of_its_items_until_the_next_section():
    rows = [row("item", 5), row("section"), row("item", 100), row("note"), row("item", 20), row("section"), row("section"),
            row("item", 7)]
    assert [item["subtotal"] for item in with_subtotals(rows)] == [None, 120, None, None, None, 0, 7, None]


def test_rows_without_sections_have_no_subtotal():
    assert with_subtotals([row("item", 5), row("note")]) == [{**row("item", 5), "subtotal": None},
                                                             {**row("note"), "subtotal": None}]


def test_each_item_takes_its_figures_in_its_place_and_a_section_or_a_note_only_its_text():
    sent = [
        SimpleNamespace(kind="section", description="Migration"),
        SimpleNamespace(kind="item", description="Hours"),
        SimpleNamespace(kind="note", description="By the hour"),
        SimpleNamespace(kind="item", description="Book"),
    ]
    figures = [{"description": "Hours", "base_amount": 100}, {"description": "Book", "base_amount": 20}]
    assert in_place(sent, figures) == [
        {"kind": "section", "description": "Migration", **TEXT_ONLY},
        {"kind": "item", "description": "Hours", "base_amount": 100},
        {"kind": "note", "description": "By the hour", **TEXT_ONLY},
        {"kind": "item", "description": "Book", "base_amount": 20},
    ]


def test_every_item_needs_its_figures():
    with pytest.raises(ValueError):
        in_place([SimpleNamespace(kind="item", description="Hours")], [])
    with pytest.raises(ValueError):
        in_place([SimpleNamespace(kind="note", description="By the hour")], [{"description": "Hours"}])


def test_the_blocks_are_numbered_in_their_order():
    blocks = [{"kind": "text", "title": "Scope", "body": "All"}, {"kind": "lines", "title": "", "body": ""}]
    assert numbered(blocks) == [
        {"position": 1, "kind": "text", "title": "Scope", "body": "All"},
        {"position": 2, "kind": "lines", "title": "", "body": ""},
    ]
