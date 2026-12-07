"""What every export writes of a report (``apps.reports.exporting``): its name, its period, who calculated it and
when, why a block has no result, and its figures, cells and tables as the language of whoever exports writes them."""

import datetime as dt

import pytest
from django.utils import translation

from apps.reports import exporting

from .conftest import HUB_DB


def plain(text: str) -> str:
    """``text`` with every run of spaces (CLDR's no-break ones too) as one space."""
    return " ".join(text.split())


def report(**fields) -> dict:
    """A report as the notebook reads it (``reports.report.detail``)."""
    return {"title": "", "period": "", "period_from": None, "period_to": None, "blocks": [], **fields}


def done(*outputs: dict, at: dt.datetime | None = None) -> dict:
    return {"status": "done", "outputs": list(outputs), "error": None, "calculated_at": at}


def failed(reason: str, message: str = "") -> dict:
    return {"status": "failed", "outputs": [], "error": {"reason": reason, "message": message}, "calculated_at": None}


# The report's name and its file


def test_a_report_is_named_by_its_title_and_an_unsaved_one_says_so_in_the_language_of_whoever_exports():
    assert exporting.name(report(title="November")) == "November"
    with translation.override("es"):
        assert exporting.name(report()) == "Informe sin nombre"


def test_a_file_is_named_without_what_no_computer_takes_and_without_end_dots_or_spaces():
    assert exporting.file_name('Sales: "card"/cash?', "pdf") == "Sales- -card-cash.pdf"
    assert exporting.file_name("Sales\nby day", "xlsx") == "Sales-by day.xlsx"
    assert exporting.file_name(" A. ", "csv") == "A.csv"


def test_a_long_request_makes_a_short_file_name():
    assert exporting.file_name("x" * 500, "csv") == "x" * 100 + ".csv"


# The period


def test_a_named_period_says_its_name_and_no_period_says_all_time():
    with translation.override("es"):
        assert exporting.period_text(report(period="this_month"), "es") == "Este mes"
        assert exporting.period_text(report(), "es") == "Todo"


def test_a_custom_period_says_its_two_days():
    custom = report(period="custom", period_from=dt.date(2026, 11, 1), period_to=dt.date(2026, 11, 30))
    assert plain(exporting.period_text(custom, "es")) == "1 nov 2026 – 30 nov 2026"


# Who calculated it and when


@HUB_DB
def test_the_report_says_who_calculated_it_and_when_its_latest_block_was():
    blocks = [
        {"result": done(at=dt.datetime(2026, 12, 1, 9, 0, tzinfo=dt.UTC))},
        {"result": done(at=dt.datetime(2026, 12, 2, 10, 15, tzinfo=dt.UTC))},
        {"result": None},
    ]
    shown = exporting.Seen(report(blocks=blocks), by="Ana", language="es", currency="EUR")
    with translation.override("es"):
        assert plain(exporting.calculated_text(shown)) == "Calculado por Ana el 2 dic 2026, 11:15"


def test_a_report_nobody_calculated_says_nothing_of_it():
    shown = exporting.Seen(report(blocks=[{"result": None}]), by="Ana", language="en", currency="EUR")
    assert exporting.calculated_text(shown) == ""


# Why a block has no result


@pytest.mark.parametrize(
    ("result", "reason"),
    [
        (None, "Este bloque no se ha calculado."),
        ({"status": "empty", "outputs": [], "error": None}, "No hay datos en este periodo."),
        (failed("timeout", "Timed out after 30 s"), "El cálculo ha tardado demasiado."),
        (failed("code_error", "KeyError: 'amount'"), "No se ha podido calcular este bloque."),
        (failed("output_too_large", "too large"), "No se ha podido calcular este bloque."),
        (failed("source_forbidden", "No puedes ver las ventas."), "No puedes ver las ventas."),
        (failed("runner_unavailable", "Inténtalo de nuevo."), "Inténtalo de nuevo."),
        (failed("source_unavailable"), "No se ha podido calcular este bloque."),
        (done(), None),
    ],
)
def test_a_block_without_a_result_says_why_in_words_for_a_person(result, reason):
    with translation.override("es"):
        assert exporting.reason(result) == reason


def test_only_a_calculated_block_has_outputs():
    figure = {"type": "figure", "label": "Sales", "value": 1.0, "format": "number"}
    assert exporting.outputs({"result": done(figure)}) == [figure]
    assert exporting.outputs({"result": failed("timeout")}) == []
    assert exporting.outputs({"result": None}) == []


# Figures and cells, in the language of whoever exports


@pytest.mark.parametrize(
    ("value", "format_", "es", "en"),
    [
        (1234.5, "currency", "1.234,50 €", "€1,234.50"),
        (12.3456, "currency", "12,35 €", "€12.35"),
        (33.333333, "percent", "33,333 %", "33.333%"),
        (21, "percent", "21 %", "21%"),
        (12345.6789, "number", "12.345,679", "12,345.679"),
        (None, "number", "—", "—"),
    ],
)
def test_a_figure_is_written_as_the_language_writes_it_the_money_in_the_business_currency(value, format_, es, en):
    figure = {"type": "figure", "label": "x", "value": value, "format": format_}
    for language, expected in (("es", es), ("en", en)):
        shown = exporting.Seen(report(), by="", language=language, currency="EUR")
        assert plain(exporting.figure_text(figure, shown)) == expected


@pytest.mark.parametrize(
    ("value", "es"),
    [
        (1234.5, "1.234,5"),
        (7, "7"),
        ("2026-11-01", "1 nov 2026"),
        ("2026-11-01T10:15:00", "1 nov 2026, 10:15"),
        ("Café", "Café"),
        ("2026-11", "2026-11"),
        (None, ""),
        (True, "Sí"),
        ([1, 2], "[1, 2]"),
    ],
)
def test_a_cell_is_written_as_the_language_writes_its_figures_and_dates(value, es):
    with translation.override("es"):
        assert plain(exporting.cell_text(value, "es")) == es


@HUB_DB
def test_a_moment_with_its_offset_is_read_on_the_business_clock():
    assert exporting.moment_of("2026-11-03T09:30:00+00:00") == dt.datetime(2026, 11, 3, 10, 30)


def test_only_iso_days_and_moments_are_read_as_dates():
    assert exporting.moment_of("2026-11-01") == dt.date(2026, 11, 1)
    assert exporting.moment_of("2026-11-01T10:15:00") == dt.datetime(2026, 11, 1, 10, 15)
    assert [exporting.moment_of(value) for value in ("20261101", "2026-13-01", "Café", 2026)] == [None, None, None, None]


# A table's data


def test_a_table_is_its_columns_and_its_rows():
    table = {"type": "table", "columns": ["Product", "Units"], "rows": [["Café", 12]]}
    assert exporting.as_table(table) == (["Product", "Units"], [["Café", 12]])


def test_a_chart_is_a_table_of_its_categories_and_values():
    chart = {"type": "chart", "kind": "bar", "title": "Sales", "labels": ["Mon", "Tue"], "values": [10.5, None]}
    with translation.override("es"):
        assert exporting.as_table(chart) == (["Categoría", "Valor"], [["Mon", 10.5], ["Tue", None]])


def test_a_chart_marks_its_value_column_with_the_format_of_its_values():
    chart = {"type": "chart", "kind": "bar", "title": "Sales", "labels": ["Mon"], "values": [10.5]}
    assert exporting.column_formats({**chart, "format": "currency"}) == {1: "currency"}
    assert exporting.column_formats({**chart, "format": "percent"}) == {1: "percent"}
    assert exporting.column_formats({**chart, "format": "number"}) == {}
    assert exporting.column_formats(chart) == {}


def test_a_block_s_data_is_its_tables_and_charts_in_their_order():
    text = {"type": "text", "text": "Hi"}
    table = {"type": "table", "columns": ["A"], "rows": []}
    chart = {"type": "chart", "kind": "line", "title": "", "labels": [], "values": []}
    assert exporting.data_outputs([text, chart, table]) == [chart, table]
