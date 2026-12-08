"""A list as a file for the person who downloads it, in the three formats a list offers: a CSV (the standard library,
with the mark Excel needs and no cell a spreadsheet would run, ``base.exports``), an Excel (XlsxWriter), whose figures
and days are figures and days the spreadsheet shows in its reader's language, and a PDF (WeasyPrint, ``base.pdf``),
a table that reads as a document: its title, what it was downloaded with, and its headers again on every page.

Each cell comes as what it is: a text, a figure, an amount (``Money``), a day, a moment on the business's clock, a
time or a yes or no."""

import csv
import datetime as dt
import io
import re
from dataclasses import dataclass
from decimal import Decimal

import xlsxwriter
from babel.numbers import format_decimal
from django.template.loader import render_to_string
from django.utils import translation
from django.utils.translation import pgettext_lazy

from base import pdf
from base.assistant.cards import moment
from base.business import babel_locale, currency_decimals, currency_symbol, money_text
from base.exports import BOM, text_cell

YES = pgettext_lazy("list file", "Yes")
NO = pgettext_lazy("list file", "No")
#: Above these many columns a PDF's page is landscape.
PORTRAIT_COLUMNS = 7
#: What Excel refuses in a sheet's name, and how long one can be.
REFUSED_IN_SHEET = re.compile(r"[\[\]:*?/\\]+")
SHEET_LENGTH = 31
#: What some computer refuses in a file's name, and how long a name grows before its extension.
REFUSED_IN_FILE = re.compile(r'[<>:"/\\|?*\x00-\x1f]+')
NAME_LENGTH = 100
#: Excel's own formats for a day, a moment and a time: it writes them as its reader's computer does.
DAY_FORMAT, MOMENT_FORMAT, TIME_FORMAT = 14, 22, 20
PDF_STYLESHEET = "base/list_file.css"


@dataclass(frozen=True)
class Money:
    """An amount in minor units of ``currency``: 1250 is 12.50 €."""

    cents: int
    currency: str

    @property
    def units(self) -> Decimal:
        return Decimal(self.cents).scaleb(-currency_decimals(self.currency))


Cell = str | int | float | Decimal | bool | Money | dt.date | dt.datetime | dt.time | None


@dataclass(frozen=True)
class Table:
    title: str
    #: What a PDF says under its title: when it was downloaded, and each filter it was downloaded with.
    lines: list[str]
    columns: list[str]
    rows: list[list[Cell]]
    language: str


def file_name(text: str, extension: str) -> str:
    """``text`` as a file's name, with a dash for what no computer takes, cut short, and ``extension``."""
    return f"{REFUSED_IN_FILE.sub('-', text)[:NAME_LENGTH].strip('-. ')}.{extension}"


def sheet_name(text: str) -> str:
    """``text`` as Excel takes a sheet's name: a dash for what it refuses, 31 characters at most, and no apostrophe or
    space at its ends."""
    return REFUSED_IN_SHEET.sub("-", text)[:SHEET_LENGTH].strip("' ")


def money_format(currency: str, language: str) -> str:
    """Excel's format of an amount with the decimals and the symbol of ``currency``."""
    decimals = currency_decimals(currency)
    return f'#,##0{"." + "0" * decimals if decimals else ""} "{currency_symbol(currency, language)}"'


def csv_file(table: Table) -> bytes:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    with translation.override(table.language):
        writer.writerow([text_cell(column) for column in table.columns])
        writer.writerows([_csv_cell(value) for value in row] for row in table.rows)
    return (BOM + buffer.getvalue()).encode()


def _csv_cell(value: Cell) -> str:
    if value is None:
        return ""
    if isinstance(value, Money):
        return str(value.units)
    if isinstance(value, bool):
        return str(YES if value else NO)
    if isinstance(value, dt.date | dt.time):
        return _csv_moment(value)
    if isinstance(value, str):
        return text_cell(value)
    return str(value)


def _csv_moment(value: dt.date | dt.time) -> str:
    """A moment as ``2026-12-08 10:30``, a day as ``2026-12-08`` and a time as ``10:30``: what any spreadsheet reads."""
    if isinstance(value, dt.datetime):
        return value.strftime("%Y-%m-%d %H:%M")
    if isinstance(value, dt.time):
        return value.strftime("%H:%M")
    return value.isoformat()


def excel_file(table: Table) -> bytes:
    buffer = io.BytesIO()
    with translation.override(table.language), xlsxwriter.Workbook(buffer, {"in_memory": True}) as book:
        _Sheet(book, table).write()
    return buffer.getvalue()


class _Sheet:
    def __init__(self, book: xlsxwriter.Workbook, table: Table) -> None:
        self.book = book
        self.table = table
        self.sheet = book.add_worksheet(sheet_name(table.title) or None)
        self.formats: dict[str | int, object] = {}

    def write(self) -> None:
        bold = self.book.add_format({"bold": True})
        for at, column in enumerate(self.table.columns):
            self.sheet.set_column(at, at, 18)
            self.sheet.write_string(0, at, column, bold)
        self.sheet.freeze_panes(1, 0)
        for line, row in enumerate(self.table.rows, start=1):
            for at, value in enumerate(row):
                self._cell(line, at, value)

    def _cell(self, line: int, at: int, value: Cell) -> None:
        """A figure as a number, an amount with its currency's format, a day, a moment or a time as one, a yes or no
        in words and a text always as text; nothing for an empty cell."""
        if value is None:
            return
        if isinstance(value, Money):
            self.sheet.write_number(line, at, float(value.units), self._format(money_format(value.currency, self.table.language)))
        elif isinstance(value, bool):
            self.sheet.write_string(line, at, str(YES if value else NO))
        elif isinstance(value, dt.datetime):
            self.sheet.write_datetime(line, at, value, self._format(MOMENT_FORMAT))
        elif isinstance(value, dt.date):
            self.sheet.write_datetime(line, at, dt.datetime.combine(value, dt.time()), self._format(DAY_FORMAT))
        elif isinstance(value, dt.time):
            self.sheet.write_datetime(line, at, value, self._format(TIME_FORMAT))
        elif isinstance(value, int | float | Decimal):
            self.sheet.write_number(line, at, float(value))
        else:
            self.sheet.write_string(line, at, str(value))

    def _format(self, number_format: str | int):
        if number_format not in self.formats:
            self.formats[number_format] = self.book.add_format({"num_format": number_format})
        return self.formats[number_format]


def pdf_file(table: Table) -> bytes:
    with translation.override(table.language):
        page = render_to_string(
            "base/list_file.html",
            {
                "language": table.language,
                "title": table.title,
                "lines": table.lines,
                "landscape": len(table.columns) > PORTRAIT_COLUMNS,
                "columns": [{"text": column, "number": _figures(table.rows, at)} for at, column in enumerate(table.columns)],
                "rows": [[_pdf_cell(value, table.language) for value in row] for row in table.rows],
            },
        )
    return pdf.render_pdf(page, stylesheets=[render_to_string(PDF_STYLESHEET)])


def _figures(rows: list[list[Cell]], at: int) -> bool:
    """Whether the column ``at`` holds figures: its cells and its header go to the right."""
    cells = [row[at] for row in rows if at < len(row) and row[at] is not None]
    return bool(cells) and all(_is_figure(cell) for cell in cells)


def _is_figure(value: Cell) -> bool:
    return isinstance(value, Money | int | float | Decimal) and not isinstance(value, bool)


def _pdf_cell(value: Cell, language: str) -> dict:
    """A cell as the language writes it."""
    return {"text": _pdf_text(value, language), "number": _is_figure(value)}


def _pdf_text(value: Cell, language: str) -> str:
    """A cell as the screens write it: a moment and a day as CLDR's medium day and short time, a figure with the
    language's separators."""
    if value is None:
        return ""
    if isinstance(value, Money):
        return money_text(value.cents, value.currency, language=language)
    if isinstance(value, bool):
        return str(YES if value else NO)
    if isinstance(value, dt.date | dt.time):
        kind = "date-time" if isinstance(value, dt.datetime) else "time" if isinstance(value, dt.time) else "date"
        return moment(value.isoformat(), kind, language) or ""
    if isinstance(value, int | float | Decimal):
        return format_decimal(value, locale=babel_locale(language))
    return str(value)
