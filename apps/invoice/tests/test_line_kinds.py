"""The rows of a document's table: only an item carries money, and a section closes with the bases of its items."""

from apps.invoice.line_kinds import LineKind, document_blocks, section_subtotals

ITEM, SECTION, NOTE = LineKind.ITEM, LineKind.SECTION, LineKind.NOTE


def test_a_section_adds_the_bases_of_its_items_down_to_the_next_section():
    rows = [(SECTION, 0), (ITEM, 1000), (NOTE, 0), (ITEM, 250), (SECTION, 0), (ITEM, 4000)]
    assert section_subtotals(rows) == [1250, None, None, None, 4000, None]


def test_items_before_the_first_section_belong_to_none():
    assert section_subtotals([(ITEM, 500), (SECTION, 0), (ITEM, 300)]) == [None, 300, None]


def test_an_empty_section_closes_at_zero_and_a_table_without_sections_has_no_subtotal():
    assert section_subtotals([(SECTION, 0), (SECTION, 0), (ITEM, 7)]) == [0, 7, None]
    assert section_subtotals([(ITEM, 500), (NOTE, 0)]) == [None, None]


def test_the_blocks_split_around_the_mark_of_the_lines_and_the_annexes_go_last():
    objective = {"kind": "text", "title": "Objective", "body": "A new shop."}
    excluded = {"kind": "text", "title": "Not included", "body": "Hosting."}
    annex = {"kind": "annex", "title": "Annex", "body": "Plans."}
    after_annex = {"kind": "text", "title": "Signed", "body": "Both parties."}
    blocks = [objective, {"kind": "lines"}, excluded, annex, after_annex]
    assert document_blocks(blocks) == ([objective], [excluded], [annex, after_annex])


def test_without_blocks_there_is_only_the_table():
    assert document_blocks([]) == ([], [], [])
