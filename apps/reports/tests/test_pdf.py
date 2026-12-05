"""The report as a PDF (``apps.reports.pdf``): its page says the report's name, its period and who calculated it and
when, and each block with what was asked and its outputs; a chart as the table of its data. Read back with a PDF
library that knows nothing of how it was printed."""

import base64
import datetime as dt
import io

import pypdfium2
import pypdfium2.raw as pdfium
from django.utils import translation
from PIL import Image

from apps.reports import exporting, pdf

from .conftest import HUB_DB

pytestmark = HUB_DB

AT = dt.datetime(2026, 12, 2, 10, 15, tzinfo=dt.UTC)


def png() -> str:
    """A small red PNG, in base64, as the isolated function hands one back."""
    buffer = io.BytesIO()
    Image.new("RGB", (40, 20), "red").save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode()


SALES = [
    {"type": "text", "text": "You sold 1,250.50."},
    {"type": "figure", "label": "Takings", "value": 1250.5, "format": "currency"},
    {"type": "figure", "label": "Tickets", "value": 48, "format": "number"},
    {"type": "chart", "kind": "bar", "title": "By weekday", "labels": ["Monday", "Tuesday"], "values": [300.25, 950]},
    {"type": "table", "columns": ["Product", "Day"], "rows": [["Espresso", "2026-11-03"]]},
    {"type": "image", "media_type": "image/png", "data": png()},
    {"type": "file", "name": "secret-ledger.xlsx", "media_type": "application/octet-stream", "data": ""},
]


def shown(language: str = "en", **report) -> exporting.Seen:
    blocks = [
        {"request": "Sales by weekday", "result": {"status": "done", "outputs": SALES, "error": None, "calculated_at": AT}},
        {"request": "Cash by session", "result": None},
    ]
    fields = {"title": "November", "period": "this_month", "period_from": None, "period_to": None, "blocks": blocks}
    return exporting.Seen({**fields, **report}, by="Ana", language=language, currency="EUR")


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
    assert f"data:image/png;base64,{SALES[5]['data']}" in page


def test_a_column_of_figures_is_aligned_to_the_right_with_its_header():
    page = pdf.report_page(shown())
    assert '<th class="num">Value</th>' in page
    assert "<th>Category</th>" in page
    assert '<td class="num">300.25</td>' in page
