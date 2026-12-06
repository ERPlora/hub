"""The report as an Excel, written with XlsxWriter: a summary sheet with the report's name, its period and who calculated
it, and each block with what was asked, its sentences and its figures; then a sheet for each table, chart (as the table
of its data) or image of a block, named by its block. Figures, days and moments go as what they are, and the
spreadsheet shows them in its reader's language; a text is always text, never a formula."""

import base64
import datetime as dt
import io
import json
import re
from typing import Any

import xlsxwriter
from django.utils import translation
from django.utils.translation import pgettext_lazy

from apps.reports import exporting
from base.business import currency_decimals, currency_symbol

CONTENT_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
SUMMARY = pgettext_lazy("reports export", "Summary")
#: What Excel refuses in a sheet's name, and how long one can be.
REFUSED = re.compile(r"[\[\]:*?/\\]+")
SHEET_LENGTH = 31
#: Excel's own formats for a day and a moment: it writes them as its reader's computer does.
DAY_FORMAT, MOMENT_FORMAT = 14, 22
#: What a block puts on a sheet of its own.
SHEETED = frozenset({"table", "chart", "image"})


def report_excel(seen: exporting.Seen) -> bytes:
    buffer = io.BytesIO()
    with translation.override(seen.language), xlsxwriter.Workbook(buffer, {"in_memory": True}) as book:
        _Writer(book, seen).write()
    return buffer.getvalue()


class _Writer:
    def __init__(self, book: xlsxwriter.Workbook, seen: exporting.Seen) -> None:
        self.book = book
        self.seen = seen
        self.bold = book.add_format({"bold": True})
        self.formats: dict[str | int, Any] = {}

    def write(self) -> None:
        summary = self.book.add_worksheet(str(SUMMARY))
        summary.set_column(0, 0, 48)
        summary.set_column(1, 1, 18)
        row = self._head(summary)
        for number, block in enumerate(self.seen.report["blocks"], start=1):
            row = self._summary_of(summary, row, number, block)
            self._sheets_of(number, block)

    def _head(self, sheet) -> int:
        """The report's name, its period and who calculated it; the next free row."""
        report = self.seen.report
        sheet.write_string(0, 0, exporting.name(report), self.bold)
        lines = [exporting.period_text(report, self.seen.language), exporting.calculated_text(self.seen)]
        lines = [line for line in lines if line]
        for at, line in enumerate(lines, start=1):
            sheet.write_string(at, 0, line)
        return len(lines) + 1

    def _summary_of(self, sheet, row: int, number: int, block: dict[str, Any]) -> int:
        sheet.write_string(row, 0, f"{number}. {block['request']}", self.bold)
        row += 1
        if reason := exporting.reason(block["result"]):
            sheet.write_string(row, 0, reason)
            row += 1
        for output in exporting.outputs(block):
            if output["type"] == "text":
                sheet.write_string(row, 0, output["text"])
            elif output["type"] == "figure":
                sheet.write_string(row, 0, output["label"])
                self._figure(sheet, (row, 1), output)
            else:
                continue
            row += 1
        return row

    def _figure(self, sheet, at: tuple[int, int], figure: dict[str, Any]) -> None:
        value = figure["value"]
        if value is None:
            return
        percent = figure["format"] == "percent"
        sheet.write_number(*at, value / 100 if percent else value, self._format(self._figure_format(figure)))

    def _figure_format(self, figure: dict[str, Any]) -> str:
        """An amount with the decimals and the symbol of the business's currency; a percentage (21 is 21 %) and a
        number, with two decimals when they have some."""
        if figure["format"] == "currency":
            decimals = currency_decimals(self.seen.currency)
            symbol = currency_symbol(self.seen.currency, self.seen.language)
            return f'#,##0{"." + "0" * decimals if decimals else ""} "{symbol}"'
        whole = float(figure["value"]).is_integer()
        if figure["format"] == "percent":
            return "0%" if whole else "0.00%"
        return "#,##0" if whole else "#,##0.00"

    def _sheets_of(self, number: int, block: dict[str, Any]) -> None:
        pieces = [output for output in exporting.outputs(block) if output["type"] in SHEETED]
        for at, piece in enumerate(pieces, start=1):
            label = f"{number}.{at}" if len(pieces) > 1 else str(number)
            sheet = self.book.add_worksheet(_sheet_name(f"{label} {block['request']}"))
            if piece["type"] == "image":
                sheet.insert_image(0, 0, "image.png", {"image_data": io.BytesIO(base64.b64decode(piece["data"]))})
            else:
                self._table(sheet, piece)

    def _table(self, sheet, piece: dict[str, Any]) -> None:
        """A table, or a chart's data; in a column of amounts or percentages, each figure with its format."""
        columns, rows = exporting.as_table(piece)
        formats = exporting.column_formats(piece)
        for at, column in enumerate(columns):
            sheet.set_column(at, at, 18)
            sheet.write_string(0, at, str(column), self.bold)
        sheet.freeze_panes(1, 0)
        for line, values in enumerate(rows, start=1):
            for at, value in enumerate(values):
                if at in formats and exporting.is_number(value):
                    self._figure(sheet, (line, at), {"value": value, "format": formats[at]})
                else:
                    self._cell(sheet, (line, at), value)

    def _cell(self, sheet, at: tuple[int, int], value: Any) -> None:
        """A day or a moment as one, a figure as a number, a text as text; nothing for an empty cell."""
        moment = exporting.moment_of(value)
        if isinstance(moment, dt.datetime):
            sheet.write_datetime(*at, moment, self._format(MOMENT_FORMAT))
        elif moment is not None:
            sheet.write_datetime(*at, dt.datetime.combine(moment, dt.time()), self._format(DAY_FORMAT))
        elif isinstance(value, bool):
            sheet.write_boolean(*at, value)
        elif isinstance(value, int | float):
            sheet.write_number(*at, value)
        elif isinstance(value, str):
            sheet.write_string(*at, value)
        elif value is not None:
            sheet.write_string(*at, json.dumps(value, ensure_ascii=False))

    def _format(self, number_format: str | int):
        if number_format not in self.formats:
            self.formats[number_format] = self.book.add_format({"num_format": number_format})
        return self.formats[number_format]


def _sheet_name(text: str) -> str:
    """``text`` as Excel takes a sheet's name: a dash for what it refuses, 31 characters at most, and no apostrophe or
    space at its ends."""
    return REFUSED.sub("-", text)[:SHEET_LENGTH].strip("' ")
