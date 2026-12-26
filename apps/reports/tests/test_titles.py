"""The title a new block is kept with names no period: the report's period sets the dates of every block, and the
person changes it for all of them."""

import pytest

from apps.reports.titles import without_period


@pytest.mark.parametrize(
    ("asked", "kept"),
    [
        # As the chat titled «How much did I sell this month?» in production.
        ("Ventas del mes", "Ventas"),
        ("Ventas totales del mes", "Ventas totales"),
        ("Ventas de este mes", "Ventas"),
        ("Total vendido este mes", "Total vendido"),
        ("¿Cuánto vendí este mes?", "¿Cuánto vendí?"),
        ("Ventas de hoy", "Ventas"),
        ("Ventas del día de hoy", "Ventas"),
        ("Gastos del mes pasado", "Gastos"),
        ("Productos más vendidos de la semana por importe", "Productos más vendidos por importe"),
        ("Ventas de los últimos 7 días", "Ventas"),
        ("Ventas por día este año", "Ventas por día"),
        ("Hoy: ventas por camarero", "Ventas por camarero"),
        ("Sales this month", "Sales"),
        ("This month's sales", "Sales"),
        ("Today's top products", "Top products"),
        ("Sales of the month by payment method", "Sales by payment method"),
        ("Expenses in the last 30 days", "Expenses"),
        ("Sales last week", "Sales"),
        # The menu of the day is a thing the business sells, not a period: only «de hoy» goes.
        ("Ventas del menú del día de hoy", "Ventas del menú del día"),
    ],
)
def test_a_new_block_s_title_leaves_out_the_period_it_names(asked, kept):
    assert without_period(asked) == kept


@pytest.mark.parametrize(
    "asked",
    [
        "Ventas",
        "¿A qué horas vendo más?",
        "Ventas por hora del día",
        "Ventas por horas del día",
        "Ventas por día de la semana",
        "Ventas por mes",
        "Sales by hour of the day",
        "Sales by day of the week",
        "Ventas de diciembre",
        "Ventas del menú del día",
        "Platos del día más vendidos",
        "Sales of the dish of the day",
        # Two periods are a comparison, which only reads as it was asked.
        "Ventas de este mes frente al mes pasado",
        "This month against last month",
        # Nothing but the period.
        "Este mes",
    ],
)
def test_a_title_that_names_no_period_or_only_reads_with_it_is_kept_as_asked(asked):
    assert without_period(asked) == asked
