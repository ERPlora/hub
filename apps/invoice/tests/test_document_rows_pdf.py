"""The A4 of a quote and of a manual invoice with sections, notes, free blocks and «attention of» (INVOICE-F33,
INVOICE-F38): printed by the real WeasyPrint and read as whoever receives it does. Each section closes with its subtotal,
each note spans the table, a row written in several lines keeps them, the blocks go above the table or under the totals
in their order, an annex starts a new page and the contact goes under the customer's name."""

import pytest

from apps.invoice.tests.conftest import HUB_DB, ctx_for, run
from apps.invoice.tests.manual import manual, page
from apps.invoice.tests.printed import opened, sizes, text
from apps.invoice.tests.quoted import WORK, make_quote
from apps.invoice.tests.test_document_rows import ANNEX, BLOCKS, EXCLUDED, HOURS, TABLE

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer")]

#: A section, an item and a note each written in several lines on the sheet, with Enter.
WEDDING = {"kind": "section", "description": "Wedding\nCeremony and party"}
SESSION = {
    "description": "Studio session\nIncludes make-up\nIncludes 10 copies",
    "quantity": "1",
    "unit_price": 15000,
    "tax_rate": "21",
}
PROOFS = {"kind": "note", "description": "Proofs by e-mail\nPrints in a week"}
#: Each line of those rows, which the paper begins a line with as the sheet does.
WRITTEN_APART = [
    "Wedding",
    "Ceremony and party",
    "Studio session",
    "Includes make-up",
    "Includes 10 copies",
    "Proofs by e-mail",
    "Prints in a week",
]


def downloaded(quote, language="en"):
    return run("invoice.quote.pdf", {"number": quote.number}, ctx_for(language=language))


def on_page(out, number: int) -> str:
    return " ".join(opened(out)[number].get_textpage().get_text_bounded().split())


def flat(out) -> str:
    return " ".join(text(out).split())


def not_starting_a_line(out, phrases) -> list[str]:
    """Which of ``phrases`` the PDF does not begin a line with, as a person reading it sees them."""
    shown = [" ".join(line.split()) for line in text(out).splitlines()]
    return [phrase for phrase in phrases if not any(line.startswith(phrase) for line in shown)]


def test_a_quote_prints_its_sections_with_their_subtotal_its_note_and_its_blocks_in_order():
    out = downloaded(make_quote(lines=TABLE, blocks=BLOCKS, customer_contact="Technical director"))
    paper = flat(out)
    expected = [
        "Reformas Lema",
        "Attention of: Technical director",
        "Objective A new shop. On the same domain.",
        "Shop migration",
        "Hours of work",
        "Hosting is billed apart.",
        "Subtotal €800.00",
        "Upkeep",
        "Subtotal €450.00",
        "TOTAL €1,512.50",
        "Not included - Hosting - Photos",
    ]
    positions = [paper.find(printed) for printed in expected]
    assert -1 not in positions, [printed for printed, at in zip(expected, positions, strict=True) if at == -1]
    assert positions == sorted(positions)


def test_a_quote_prints_each_row_in_the_lines_it_was_written_in():
    out = downloaded(make_quote(lines=[WEDDING, SESSION, PROOFS]))
    assert not_starting_a_line(out, WRITTEN_APART) == []


def test_a_manual_invoice_prints_each_row_in_the_lines_it_was_written_in():
    answer = manual(lines=[WEDDING, SESSION, PROOFS])
    out = run("invoice.invoice.pdf", {"invoice_id": str(answer.id)})
    assert not_starting_a_line(out, WRITTEN_APART) == []


def test_a_section_adds_no_rate_of_zero_to_the_taxes_of_a_quote():
    paper = flat(downloaded(make_quote(lines=TABLE)))
    assert "VAT 21% (€1,250.00) €262.50" in paper
    assert "VAT 0%" not in paper


def test_an_annex_starts_a_new_page():
    out = downloaded(make_quote(lines=[WORK], blocks=[EXCLUDED, ANNEX]))
    assert len(sizes(out)) == 2
    first, second = on_page(out, 0), on_page(out, 1)
    assert "Not included" in first and "Annex" not in first
    assert second.startswith("Annex Plans of the shop.")


def test_the_page_of_a_manual_invoice_shows_its_rows_blocks_and_contact_in_spanish():
    answer = manual(lines=[*TABLE[:3], HOURS], blocks=BLOCKS, customer_contact="Directora técnica")
    html = page(answer, "es")
    for printed in (
        "A la atención de: Directora técnica",
        "Shop migration",
        "Subtotal",
        "Hosting is billed apart.",
        "Objective",
        'class="block annex"',
    ):
        assert printed in html, printed
    assert html.index("Objective") < html.index("Shop migration") < html.index("Not included")


def test_a_document_without_rows_or_blocks_prints_as_before():
    html = page(manual())
    assert "Subtotal" not in html and '<section class="block' not in html and "Attention of" not in html
