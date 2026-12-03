"""What the A4 prints of a table: each section's items close with their subtotal, and a note spans the table."""

from types import SimpleNamespace

from apps.invoice.queries.printed_rows import printed_blocks, printed_rows


def row(kind: str, description: str, base: int = 0):
    return SimpleNamespace(kind=kind, description=description, base_amount=base)


def test_each_section_closes_where_the_next_one_starts_and_the_last_one_at_the_end():
    lines = [row("item", "Loose", 100), row("section", "A"), row("item", "One", 200), row("note", "Mind it")]
    lines += [row("section", "B"), row("item", "Two", 300)]
    printed = printed_rows(lines, lambda line: {"amount": str(line.base_amount)}, lambda cents: f"{cents} c")
    assert printed == [
        {"kind": "item", "amount": "100"},
        {"kind": "section", "description": "A"},
        {"kind": "item", "amount": "200"},
        {"kind": "note", "description": "Mind it", "keep": True},
        {"kind": "subtotal", "amount": "200 c"},
        {"kind": "section", "description": "B"},
        {"kind": "item", "amount": "300"},
        {"kind": "subtotal", "amount": "300 c"},
    ]


def test_the_notes_that_close_a_section_keep_with_its_items_and_no_other_note_does():
    lines = [row("section", "A"), row("note", "First"), row("item", "One", 200), row("note", "Mind it"), row("note", "And this")]
    lines += [row("section", "B"), row("note", "Open"), row("item", "Two", 300)]
    printed = printed_rows(lines, lambda line: {"description": line.description}, str)
    kept = [(one["description"], one.get("keep", False)) for one in printed if one["kind"] == "note"]
    assert kept == [("First", False), ("Mind it", True), ("And this", True), ("Open", False)]


def test_a_table_without_sections_has_no_subtotal_row():
    assert printed_rows([row("item", "One", 5)], lambda line: {}, str) == [{"kind": "item"}]


def test_the_blocks_are_split_around_the_table():
    text = {"kind": "text", "title": "T", "body": "B"}
    assert printed_blocks([text, {"kind": "lines"}]) == {"blocks_before": [text], "blocks_after": [], "annexes": []}
