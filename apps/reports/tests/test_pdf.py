"""The report as a PDF (``apps.reports.pdf``): its page says the report's name, its period and who calculated it and
when, and each block with what was asked and its outputs; a chart as the table of its data. Read back with a PDF
library that knows nothing of how it was printed."""

import pypdfium2
import pypdfium2.raw as pdfium
from django.utils import translation

from apps.reports import pdf

from .conftest import AMOUNTS, CHART_AMOUNTS, HUB_DB, IMAGE, SALES, block, seen

pytestmark = HUB_DB


def shown(language: str = "en", **report):
    return seen([block("Sales by weekday", SALES), block("Cash by session")], language, **report)


def opened(content: bytes) -> pypdfium2.PdfDocument:
    return pypdfium2.PdfDocument(content)


def text_of(content: bytes) -> str:
    return " ".join(" ".join(page.get_textpage().get_text_bounded() for page in opened(content)).split())


def images_of(content: bytes) -> int:
    return sum(len(list(page.get_objects(filter=[pdfium.FPDF_PAGEOBJ_IMAGE]))) for page in opened(content))


def test_the_pdf_says_the_report_and_each_block_with_its_outputs_and_a_chart_as_its_data():
    printed = pdf.report_pdf(shown())
    said = text_of(printed)
    assert printed.startswith(b"%PDF-")
    for words in (
        "November",
        "This month",
        "Calculated by Ana on Dec 2, 2026, 11:15",
        "1. Sales by weekday",
        "You sold 1,250.50.",
        "Takings €1,250.50",
        "Tickets 48",
        "By weekday",
        "Category Value",
        "Monday 300.25",
        "Tuesday 950",
        "Product Day",
        "Espresso Nov 3, 2026",
        "2. Cash by session",
        "This block has not been calculated.",
    ):
        assert words in said
    assert images_of(printed) == 1
    assert "secret-ledger" not in said


def test_the_pdf_is_written_in_the_language_of_whoever_exports():
    with translation.override("en"):
        said = text_of(pdf.report_pdf(shown("es", title="")))
    for words in (
        "Informe sin nombre",
        "Este mes",
        "Calculado por Ana el 2 dic 2026, 11:15",
        "Takings 1.250,50 €",
        "Categoría Valor",
        "Monday 300,25",
        "Espresso 3 nov 2026",
        "Este bloque no se ha calculado.",
    ):
        assert words in said


def test_what_the_report_says_is_printed_as_text_never_as_markup():
    page = pdf.report_page(shown(title="<b>Mine</b>"))
    assert "<b>Mine</b>" not in page
    assert "&lt;b&gt;Mine&lt;/b&gt;" in page


def test_the_page_carries_its_image_inside_and_names_its_language():
    page = pdf.report_page(shown("es"))
    assert '<html lang="es">' in page
    assert f"data:image/png;base64,{IMAGE['data']}" in page


def test_a_column_of_figures_is_aligned_to_the_right_with_its_header():
    page = pdf.report_page(shown())
    assert '<th class="num">Value</th>' in page
    assert "<th>Category</th>" in page
    assert '<td class="num">300.25</td>' in page


def test_a_table_writes_its_amounts_and_percentages_as_its_figures_are_written():
    for language, words in (("en", "Card €665.60 97.1% Cash €19.80"), ("es", "Card 665,60 € 97,1 % Cash 19,80 €")):
        assert words in text_of(pdf.report_pdf(seen([block("Sales by method", [AMOUNTS])], language)))
    assert '<td class="num">€665.60</td>' in pdf.report_page(seen([block("Sales by method", [AMOUNTS])]))


def test_a_chart_of_amounts_writes_its_values_as_its_figures_are_written():
    for language, words in (("en", "Monday €300.25 Tuesday €950.00"), ("es", "Monday 300,25 € Tuesday 950,00 €")):
        assert words in text_of(pdf.report_pdf(seen([block("Sales by weekday", [CHART_AMOUNTS])], language)))


def test_the_page_carries_no_styles_of_its_own_and_prints_with_the_report_s_stylesheet(monkeypatch):
    printed = {}

    def spy(html, *, stylesheets=()):
        printed.update(html=html, stylesheets=list(stylesheets))
        return b"%PDF-"

    monkeypatch.setattr(pdf.pdf, "render_pdf", spy)
    pdf.report_pdf(shown())
    assert "<style" not in printed["html"] and "style=" not in printed["html"]
    assert len(printed["stylesheets"]) == 1
    assert "@page" in printed["stylesheets"][0] and ".num" in printed["stylesheets"][0]
