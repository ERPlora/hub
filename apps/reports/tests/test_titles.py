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
        # A month or a year by its name, as the chat titled «¿Cuánto vendimos en diciembre?» and «… el año pasado?»
        # on the 1st of January over the figures of that day.
        ("Ventas de diciembre de 2026", "Ventas"),
        ("Ventas de diciembre", "Ventas"),
        ("Ventas 2026", "Ventas"),
        ("Gastos 2026", "Gastos"),
        ("Gastos de 2026", "Gastos"),
        ("Ventas del año 2026", "Ventas"),
        ("Ventas por mes de 2026", "Ventas por mes"),
        ("¿Cuánto vendimos en diciembre?", "¿Cuánto vendimos?"),
        ("Ventas del 25 de diciembre", "Ventas"),
        ("Ventas del 25 de diciembre de 2026", "Ventas"),
        ("Ventas en enero 2027", "Ventas"),
        ("Sales in December 2026", "Sales"),
        ("Sales for December", "Sales"),
        ("December sales", "Sales"),
        ("December's sales", "Sales"),
        ("Sales on December 25, 2026", "Sales"),
        ("Expenses in 2026", "Expenses"),
        ("2026 sales", "Sales"),
        # A number that is of the word before it («Top 10», «Mesa 12») is no day: only the month goes.
        ("Top 10 de diciembre", "Top 10"),
        ("Mesa 12 de diciembre", "Mesa 12"),
        ("Top 5 productos de enero de 2027", "Top 5 productos"),
        ("Los 3 productos más vendidos de marzo", "Los 3 productos más vendidos"),
        ("Top 20 de 2026", "Top 20"),
        ("Top 10 del 1 al 15 de diciembre", "Top 10"),
        ("Top 10 in December", "Top 10"),
        ("Ventas el 10 de diciembre", "Ventas"),
        ("10 de diciembre: ventas", "Ventas"),
        ("Ventas de Julio", "Ventas"),
        ("Ventas de Julio de 2026", "Ventas"),
        # A day also comes after «día» or after a colon, a comma or a dash.
        ("Ventas del día 10 de diciembre", "Ventas"),
        ("Ventas: 10 de diciembre", "Ventas"),
        ("Ventas - 10 de diciembre", "Ventas"),
        ("Ventas, 10 de diciembre de 2026", "Ventas"),
        ("Top 10: 5 de diciembre", "Top 10"),
        # Some days of a month are one period, not a day and a number left behind.
        ("Ventas del 1 al 15 de diciembre", "Ventas"),
        ("Ventas del 1 al 15 de diciembre de 2026", "Ventas"),
        ("Ventas entre el 1 y el 15 de diciembre", "Ventas"),
        ("Sales from December 1 to 15", "Sales"),
        ("Sales between December 1 and 15, 2026", "Sales"),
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
        "Ventas del menú del día",
        "Platos del día más vendidos",
        "Sales of the dish of the day",
        # Two periods are a comparison, which only reads as it was asked.
        "Ventas de este mes frente al mes pasado",
        "This month against last month",
        "Ventas de noviembre frente a diciembre",
        "Ventas de 2025 y 2026",
        "Sales from November to December",
        # A number or a word that is no month nor year.
        "Top 10 productos",
        "Ventas de salsa mayo",
        "Sales that may grow",
        "Mesa 12",
        # Nothing but the period.
        "Este mes",
    ],
)
def test_a_title_that_names_no_period_or_only_reads_with_it_is_kept_as_asked(asked):
    assert without_period(asked) == asked
