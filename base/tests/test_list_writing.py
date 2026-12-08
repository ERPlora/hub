"""The words of a list's file in the Hub: an amount in its currency as the screens write it, a figure with the
language's separators and a day, a moment or a time as CLDR's medium day and short time, in the language of the
person who downloads it."""

import datetime as dt
import io
from decimal import Decimal

import openpyxl
import pypdfium2
from live import list_files
from live.list_files import Money, Table

from base.list_writing import BusinessWriting, money_format

SPANISH, ENGLISH = BusinessWriting("es"), BusinessWriting("en")


def test_an_amount_is_in_the_units_of_its_currency():
    assert SPANISH.units(Money(1250, "EUR")) == Decimal("12.50")
    assert SPANISH.units(Money(1500, "JPY")) == Decimal(1500)


def test_an_amount_reads_as_the_screens_write_it_in_the_persons_language():
    assert SPANISH.money(Money(1250, "EUR")) == "12,50\xa0€"
    assert ENGLISH.money(Money(1250, "EUR")) == "€12.50"


def test_excels_format_of_an_amount_has_its_currencys_decimals_and_symbol():
    assert money_format("EUR", "es") == '#,##0.00 "€"'
    assert money_format("JPY", "es") == '#,##0 "JPY"'
    assert ENGLISH.money_format("USD") == '#,##0.00 "$"'


def test_a_figure_has_the_languages_separators():
    assert SPANISH.figure(Decimal("1.5")) == "1,5"
    assert ENGLISH.figure(12345) == "12,345"


def test_a_day_a_moment_and_a_time_read_as_cldrs_medium_day_and_short_time():
    assert SPANISH.moment(dt.datetime(2026, 12, 8, 10, 30)) == "8 dic 2026, 10:30"
    assert SPANISH.moment(dt.date(2026, 12, 8)) == "8 dic 2026"
    assert SPANISH.moment(dt.time(10, 30)) == "10:30"


def test_a_list_downloaded_in_the_hub_carries_its_words():
    table = Table(
        title="Ventas",
        lines=[],
        columns=["Número", "Total", "Líneas"],
        rows=[["T-1", Money(1250, "EUR"), Decimal("1.5")]],
        writing=SPANISH,
    )
    [page] = pypdfium2.PdfDocument(list_files.pdf_file(table))
    assert all(said in page.get_textpage().get_text_range() for said in ("12,50", "€", "1,5"))
    sheet = openpyxl.load_workbook(io.BytesIO(list_files.excel_file(table))).active
    assert (sheet["B2"].value, sheet["B2"].number_format) == (12.5, '#,##0.00 "€"')
