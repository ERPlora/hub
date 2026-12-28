"""Reading the bank: the charges, with their state, the expense each goes with and the statement each came in, searched,
filtered and sorted a page at a time; and the statements uploaded, newest first. Only who sees the bank reads them."""

import datetime as dt

import pytest
from live.errors import PermissionDenied

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_charge, make_expense, make_statement, run

pytestmark = HUB_DB


def charges(ctx=None, **params):
    return run("expense.charge.list", params, ctx)


@pytest.fixture
def three():
    """A charge without invoice, one with its expense and one that needs none, of one statement."""
    statement = make_statement(file_name="october.xlsx")
    expense = make_expense(total=12100, supplier_name="Iberdrola", number="F-12", issue_date=dt.date(2026, 10, 1))
    return {
        "missing": make_charge(statement=statement, date=dt.date(2026, 10, 20), description="BAR PEPE", amount=1550),
        "matched": make_charge(statement=statement, date=dt.date(2026, 10, 3), description="RECIBO IBERDROLA", expense=expense),
        "not_needed": make_charge(
            statement=statement, date=dt.date(2026, 10, 10), description="COMISION", amount=900, no_invoice_needed=True
        ),
    }


def test_each_charge_says_its_state_its_expense_and_its_statement(three):
    page = charges()
    assert page.total == 3
    assert [(row.description, row.status) for row in page.rows] == [
        ("BAR PEPE", "missing"),
        ("COMISION", "not_needed"),
        ("RECIBO IBERDROLA", "matched"),
    ]
    matched = page.rows[2]
    assert (matched.expense.supplier_name, matched.expense.number, matched.expense.status) == ("Iberdrola", "F-12", "to_review")
    assert matched.expense.issue_date == dt.date(2026, 10, 1)
    assert (matched.statement_id, matched.statement_name) == (three["matched"].statement_id, "october.xlsx")
    assert page.rows[0].expense is None


@pytest.mark.parametrize("status", ["missing", "matched", "not_needed"])
def test_the_charges_are_filtered_by_state(three, status):
    assert [row.id for row in charges(status=status).rows] == [three[status].pk]


def test_the_charges_are_searched_by_description_and_filtered_by_statement_and_dates(three):
    other = make_charge(statement=make_statement(file_name="november.csv"), date=dt.date(2026, 11, 2), description="BAR PEPE")
    assert {row.id for row in charges(search="pepe").rows} == {three["missing"].pk, other.pk}
    assert [row.id for row in charges(statement_id=str(other.statement_id)).rows] == [other.pk]
    assert [row.id for row in charges(date_from="2026-10-05", date_to="2026-10-31").rows] == [
        three["missing"].pk,
        three["not_needed"].pk,
    ]


@pytest.mark.parametrize(
    ("sort", "direction", "expected"),
    [
        ("amount", "asc", ["COMISION", "BAR PEPE", "RECIBO IBERDROLA"]),
        ("description", "asc", ["BAR PEPE", "COMISION", "RECIBO IBERDROLA"]),
        ("date", "asc", ["RECIBO IBERDROLA", "COMISION", "BAR PEPE"]),
    ],
)
def test_the_charges_sort_by_a_column(three, sort, direction, expected):
    assert [row.description for row in charges(sort=sort, dir=direction).rows] == expected


def test_the_charges_come_a_page_at_a_time(three):
    page = charges(limit=2, offset=2)
    assert (page.total, len(page.rows), page.limit, page.offset) == (3, 1, 2, 2)


def test_the_statements_newest_first_with_their_period_and_charges():
    make_statement(file_name="september.csv", charges_read=4)
    make_statement(file_name="october.xlsx", charges_read=7, period_from=dt.date(2026, 10, 1), period_to=dt.date(2026, 10, 30))
    page = run("expense.statement.list", {})
    assert [(row.file_name, row.charges_read) for row in page.rows] == [("october.xlsx", 7), ("september.csv", 4)]
    assert (page.rows[0].period_from, page.rows[0].period_to) == (dt.date(2026, 10, 1), dt.date(2026, 10, 30))
    assert page.total == 2


@pytest.mark.parametrize("role", ["hub_manager", "hub_accountant", "hub_employee"])
@pytest.mark.parametrize("name", ["expense.charge.list", "expense.statement.list"])
def test_only_who_sees_the_bank_reads_it(role, name):
    with pytest.raises(PermissionDenied):
        run(name, {}, ctx_for(role))


@pytest.mark.parametrize("role", ["hub_owner", "hub_admin"])
def test_the_owner_and_the_administrator_see_the_bank(role):
    assert charges(ctx_for(role)).total == 0


def test_a_charge_shows_and_is_found_by_its_details():
    make_charge(description="ADEUDO A SU CARGO", details="IBERDROLA CLIENTES SAU")
    make_charge(description="ADEUDO A SU CARGO", details="SEGUROS LA AMABLE")
    page = charges(search="amable")
    assert [(row.description, row.details) for row in page.rows] == [("ADEUDO A SU CARGO", "SEGUROS LA AMABLE")]


def test_a_charge_names_its_expense_as_the_expenses_list_does_its_supplier_else_its_document():
    make_charge(description="RECIBO IBERDROLA", expense=make_expense(supplier_name="Iberdrola", file_name="iberdrola.pdf"))
    make_charge(description="PAGO CON TARJETA", expense=make_expense(supplier_name="", file_name="ticket-gasolinera.jpg"))
    names = {row.description: row.expense.title for row in charges().rows}
    assert names == {"RECIBO IBERDROLA": "Iberdrola", "PAGO CON TARJETA": "ticket-gasolinera.jpg"}


def test_a_charge_says_how_far_it_is_from_its_expenses_total_only_when_they_differ():
    make_charge(description="RECIBO", amount=4840, expense=make_expense(total=4840))
    make_charge(description="POR REVISAR", amount=6050, expense=make_expense(total=0))
    make_charge(description="DE MENOS", amount=1000, expense=make_expense(total=1210))
    make_charge(description="SIN FACTURA", amount=1550)
    gaps = {row.description: row.difference for row in charges().rows}
    assert gaps == {"RECIBO": None, "POR REVISAR": 6050, "DE MENOS": -210, "SIN FACTURA": None}
