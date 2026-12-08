"""A block's CSV (``apps.reports.csv_file``): its table, or else the data of its chart, from the result whoever downloads
calculated; figures and dates as the calculation gives them, for any spreadsheet to read, and no text a spreadsheet
would run as a formula."""

import csv
import io

from django.utils import translation
from live.list_files import BOM

from apps.reports import csv_file

TABLE = {
    "type": "table",
    "columns": ["Product", "Day", "Units", "Paid", "Note", "Tags"],
    "rows": [["Espresso", "2026-11-03", 1250.5, True, "=HYPERLINK(\"x\")", ["a", "b"]], ["Tea", None, -3, False, "", None]],
}
CHART = {"type": "chart", "kind": "bar", "title": "By weekday", "labels": ["Monday", "Tuesday"], "values": [300.25, None]}


def block(*outputs: dict, status: str = "done") -> dict:
    return {"request": "Sales", "result": {"status": status, "outputs": list(outputs), "error": None}}


def rows_of(content: bytes) -> list[list[str]]:
    text = content.decode("utf-8")
    assert text.startswith(BOM)
    return list(csv.reader(io.StringIO(text.removeprefix(BOM))))


def test_a_block_s_table_with_its_figures_and_dates_as_the_calculation_gives_them():
    assert rows_of(csv_file.block_csv(block(TABLE), "en")) == [
        ["Product", "Day", "Units", "Paid", "Note", "Tags"],
        ["Espresso", "2026-11-03", "1250.5", "true", "'=HYPERLINK(\"x\")", '["a", "b"]'],
        ["Tea", "", "-3", "false", "", ""],
    ]


def test_amounts_and_percentages_go_as_the_numbers_the_calculation_gives_never_as_text():
    marked = {**TABLE, "formats": {"Units": "currency"}}
    assert rows_of(csv_file.block_csv(block(marked), "es"))[1][2] == "1250.5"


def test_the_table_wins_over_the_chart_whatever_their_order():
    assert rows_of(csv_file.block_csv(block(CHART, TABLE), "en"))[0][0] == "Product"


def test_without_a_table_the_data_of_its_chart_with_headers_in_the_language_of_whoever_downloads():
    with translation.override("en"):
        assert rows_of(csv_file.block_csv(block(CHART), "es")) == [
            ["Categoría", "Valor"],
            ["Monday", "300.25"],
            ["Tuesday", ""],
        ]


def test_a_block_without_a_table_or_a_chart_calculated_has_no_csv():
    figure = {"type": "figure", "label": "Takings", "value": 1.0, "format": "currency"}
    assert csv_file.block_csv(block(figure), "en") is None
    assert csv_file.block_csv(block(status="failed"), "en") is None
    assert csv_file.block_csv({"request": "Sales", "result": None}, "en") is None
