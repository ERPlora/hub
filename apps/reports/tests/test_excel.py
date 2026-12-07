"""The report as an Excel (``apps.reports.excel``): a summary sheet with the report's name, its period, who calculated it,
and each block with what was asked, its sentences and its figures; and a sheet for each table, chart or image of a
block. Read back with openpyxl, which knows nothing of how it was written."""

import datetime as dt
import io

import openpyxl
from django.utils import translation

from apps.reports import excel, exporting

from .conftest import AMOUNTS, CHART, CHART_AMOUNTS, HUB_DB, SALES, TABLE, block, seen

pytestmark = HUB_DB


def shown(language: str = "en", **report) -> exporting.Seen:
    blocks = [block("Sales by weekday", SALES), block("Cash: [by] session?"), block("Customers", [TABLE])]
    return seen(blocks, language, **report)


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


def test_a_table_writes_its_amounts_and_percentages_as_numbers_with_the_formats_of_its_figures():
    sheet = opened(seen([block("Sales by method", [AMOUNTS])]))["1 Sales by method"]
    assert values(sheet) == [["Method", "Amount", "Share"], ["Card", 665.6, 0.971], ["Cash", 19.8]]
    assert [sheet[at].number_format for at in ("B2", "B3", "C2")] == ['#,##0.00 "€"', '#,##0.00 "€"', "0.00%"]


def test_a_chart_of_amounts_keeps_its_values_numbers_with_the_format_of_its_figures():
    sheet = opened(seen([block("Sales by weekday", [CHART_AMOUNTS])]))["1 Sales by weekday"]
    assert values(sheet) == [["Category", "Value"], ["Monday", 300.25], ["Tuesday", 950]]
    assert [sheet[at].number_format for at in ("B2", "B3")] == ['#,##0.00 "€"', '#,##0.00 "€"']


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
    blocks = [block("Cash: [by] session? / card \\ " + "x" * 40, [CHART])]
    book = opened(seen(blocks))
    assert book.sheetnames[1] == "1 Cash- -by- session- - card -"
    assert len(book.sheetnames[1]) <= 31
