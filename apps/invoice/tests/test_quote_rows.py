"""What is left to invoice of a quote (INVOICE-F35): each item with the quantity its invoices have not taken yet, a section
only when one of the rows it heads comes, and every note, all in their order, each item naming the quote's item it comes
from."""

from decimal import Decimal

from apps.invoice.models_quote import QuoteLine
from apps.invoice.quote_rows import rows_left


def item(description: str, quantity: str, invoiced: str = "0", position: int = 1) -> QuoteLine:
    return QuoteLine(
        position=position,
        kind="item",
        description=description,
        quantity=Decimal(quantity),
        invoiced_quantity=Decimal(invoiced),
        unit_price=Decimal("4000.00"),
        tax_rate=Decimal("21.00"),
    )


def text(kind: str, description: str) -> QuoteLine:
    return QuoteLine(kind=kind, description=description, quantity=0, unit_price=0, tax_rate=0)


def shown(rows: list[dict]) -> list[tuple]:
    return [(row["kind"], row["description"], row.get("quantity")) for row in rows]


def test_nothing_invoiced_yet_leaves_every_row_as_the_quote_says_it():
    lines = [text("section", "Labour"), item("Hours", "20", position=2), text("note", "On site"), item("Travel", "1", position=4)]
    rows = rows_left(lines)
    assert shown(rows) == [
        ("section", "Labour", None),
        ("item", "Hours", Decimal("20")),
        ("note", "On site", None),
        ("item", "Travel", Decimal("1")),
    ]
    assert [row.get("quote_position") for row in rows] == [None, 2, None, 4]
    assert (rows[1]["unit_price"], rows[1]["tax_rate"]) == (4000, Decimal("21.00"))


def test_an_item_brings_only_the_quantity_its_invoices_have_not_taken():
    rows = rows_left([item("Hours", "20", invoiced="12.5"), item("Travel", "1", invoiced="1")])
    assert shown(rows) == [("item", "Hours", Decimal("7.5"))]


def test_an_item_invoiced_beyond_its_quantity_brings_nothing():
    assert rows_left([item("Hours", "20", invoiced="25"), item("Travel", "1")])[0]["description"] == "Travel"


def test_a_section_comes_only_with_a_row_it_heads():
    lines = [
        text("section", "Labour"),
        item("Hours", "20", invoiced="20"),
        text("section", "Materials"),
        item("Cement", "3", invoiced="1"),
        text("section", "Cleaning"),
        item("Skip", "1", invoiced="1"),
    ]
    assert shown(rows_left(lines)) == [("section", "Materials", None), ("item", "Cement", Decimal("2"))]


def test_a_note_always_comes_and_brings_its_section():
    lines = [text("section", "Labour"), item("Hours", "20", invoiced="20"), text("note", "Done on Monday")]
    assert shown(rows_left(lines)) == [("section", "Labour", None), ("note", "Done on Monday", None)]


def test_a_quote_invoiced_in_full_leaves_nothing():
    assert rows_left([text("section", "Labour"), item("Hours", "20", invoiced="20")]) == []
