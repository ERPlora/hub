"""The report as an Excel (``apps.reports.excel``): a summary sheet with the report's name, its period, who calculated it,
and each block with what was asked, its sentences and its figures; and a sheet for each table, chart or image of a
block. Read back with openpyxl, which knows nothing of how it was written."""

import base64
import datetime as dt
import io

import openpyxl
from django.utils import translation
from PIL import Image

from apps.reports import excel, exporting

from .conftest import HUB_DB

pytestmark = HUB_DB

AT = dt.datetime(2026, 12, 2, 10, 15, tzinfo=dt.UTC)


def png() -> str:
    buffer = io.BytesIO()
    Image.new("RGB", (40, 20), "red").save(buffer, format="PNG")
    return base64.b64encode(buffer.getvalue()).decode()


SALES = [
    {"type": "text", "text": "You sold 1,250.50."},
    {"type": "figure", "label": "Takings", "value": 1250.5, "format": "currency"},
    {"type": "figure", "label": "Tickets", "value": 48, "format": "number"},
    {"type": "figure", "label": "Card share", "value": 21, "format": "percent"},
    {"type": "chart", "kind": "bar", "title": "By weekday", "labels": ["Monday", "Tuesday"], "values": [300.25, 950]},
    {"type": "table", "columns": ["Product", "Day", "At", "Paid", "Note"], "rows": [
        ["Espresso", "2026-11-03", "2026-11-03T09:30:00", True, "=HYPERLINK(\"x\")"],
        ["Tea", None, None, False, None],
    ]},
    {"type": "image", "media_type": "image/png", "data": png()},
]


def shown(language: str = "en", **report) -> exporting.Seen:
    blocks = [
        {"request": "Sales by weekday", "result": {"status": "done", "outputs": SALES, "error": None, "calculated_at": AT}},
        {"request": "Cash: [by] session?", "result": None},
        {"request": "Customers", "result": {"status": "done", "outputs": [SALES[5]], "error": None, "calculated_at": AT}},
    ]
    fields = {"title": "November", "period": "this_month", "period_from": None, "period_to": None, "blocks": blocks}
    return exporting.Seen({**fields, **report}, by="Ana", language=language, currency="EUR")


def opened(seen: exporting.Seen) -> openpyxl.Workbook:
    return openpyxl.load_workbook(io.BytesIO(excel.report_excel(seen)))


def values(sheet) -> list[list]:
    return [[cell for cell in row if cell is not None] for row in sheet.iter_rows(values_only=True)]


def test_a_summary_sheet_then_a_sheet_per_table_chart_or_image_named_by_its_block():
    book = opened(shown())
    assert book.sheetnames == [
        "Summary",
        "1.1 Sales by weekday",
        "1.2 Sales by weekday",
        "1.3 Sales by weekday",
        "3 Customers",
    ]


def test_the_summary_says_the_report_and_each_block_with_its_sentences_and_figures():
    summary = opened(shown())["Summary"]
    rows = values(summary)
    assert rows[0] == ["November"]
    assert rows[1] == ["This month"]
    assert " ".join(rows[2][0].split()) == "Calculated by Ana on Dec 2, 2026, 11:15 AM"
    assert rows[3:] == [
        ["1. Sales by weekday"],
        ["You sold 1,250.50."],
        ["Takings", 1250.5],
        ["Tickets", 48],
        ["Card share", 0.21],
        ["2. Cash: [by] session?"],
        ["This block has not been calculated."],
        ["3. Customers"],
    ]
    assert summary["A1"].font.bold and summary["A4"].font.bold


def test_a_figure_is_a_number_with_the_format_of_its_kind():
    summary = opened(shown())["Summary"]
    assert [summary[f"B{row}"].number_format for row in (6, 7, 8)] == ['#,##0.00 "€"', "#,##0", "0%"]


def test_a_chart_sheet_is_the_table_of_its_categories_and_values():
    book = opened(shown())
    assert values(book["1.1 Sales by weekday"]) == [["Category", "Value"], ["Monday", 300.25], ["Tuesday", 950]]


def test_a_table_sheet_keeps_texts_figures_days_and_moments_as_what_they_are():
    sheet = opened(shown())["1.2 Sales by weekday"]
    assert values(sheet) == [
        ["Product", "Day", "At", "Paid", "Note"],
        ["Espresso", dt.datetime(2026, 11, 3), dt.datetime(2026, 11, 3, 9, 30), True, '=HYPERLINK("x")'],
        ["Tea", False],
    ]
    assert (sheet["B2"].is_date, sheet["C2"].is_date) == (True, True)
    assert sheet["E2"].data_type == "s"
    assert sheet["A1"].font.bold


def test_an_image_has_its_own_sheet():
    assert len(opened(shown())["1.3 Sales by weekday"]._images) == 1


def test_the_excel_is_written_in_the_language_of_whoever_exports():
    with translation.override("en"):
        book = opened(shown("es", title=""))
    assert book.sheetnames[0] == "Resumen"
    rows = values(book["Resumen"])
    assert rows[:2] == [["Informe sin nombre"], ["Este mes"]]
    assert ["Este bloque no se ha calculado."] in rows
    assert values(book["1.1 Sales by weekday"])[0] == ["Categoría", "Valor"]


def test_a_sheet_is_named_without_what_excel_refuses_and_never_longer_than_it_takes():
    blocks = [{"request": "Cash: [by] session? / card \\ " + "x" * 40, "result": {
        "status": "done", "outputs": [SALES[4]], "error": None, "calculated_at": AT}}]
    book = opened(shown(blocks=blocks))
    assert book.sheetnames[1] == "1 Cash- -by- session- - card -"
    assert len(book.sheetnames[1]) <= 31
