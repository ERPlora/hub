"""Reading the expenses: the list with its search, filters and pages, one expense whole with its possible duplicates, and
its document; each of business A only, and only for whoever may see the expenses."""

import datetime as dt
import json

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import NotFound, PermissionDenied

from apps.expense.tests.conftest import keep_file, HUB_DB, PDF, ctx_for, make_expense, ready_to_confirm, run
from base.tenancy.context import current_alias

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_files")]


def listed(**params):
    return run("expense.expense.list", params)


def test_the_list_is_newest_first_a_page_at_a_time():
    first = make_expense(supplier_name="First")
    second = make_expense(supplier_name="Second")
    page = listed(limit=1)
    assert (page.total, [row.id for row in page.rows]) == (2, [second.id])
    assert [row.id for row in listed(limit=1, offset=1).rows] == [first.id]


def test_the_list_sorts_by_the_column_asked_both_ways_over_every_page():
    reading = make_expense(file_name="scan.pdf", status="reading", total=300, issue_date=None)
    bar = make_expense(supplier_name="bar Pepe", number="B-2", total=1200, issue_date=dt.date(2026, 11, 2), paid=True)
    acme = make_expense(supplier_name="Acme", number="A-9", total=500, issue_date=dt.date(2026, 11, 5), status="confirmed")

    def ids(**params) -> list:
        return [row.id for row in listed(**params).rows]

    assert ids(sort="supplier_name", dir="asc") == [acme.id, bar.id, reading.id]
    assert ids(sort="supplier_name", dir="desc", limit=1) == [reading.id]
    assert ids(sort="total", dir="desc") == [bar.id, acme.id, reading.id]
    assert ids(sort="issue_date", dir="asc") == [bar.id, acme.id, reading.id]
    assert ids(sort="issue_date", dir="desc") == [acme.id, bar.id, reading.id]
    assert ids(sort="number", dir="asc")[0] == reading.id
    assert ids(sort="status", dir="asc") == [acme.id, reading.id, bar.id]
    assert ids(sort="paid", dir="desc")[0] == bar.id


def test_each_row_carries_its_base_and_vat_summed_from_its_tax_lines():
    split = make_expense(lines=[(10000, "21.00", 2100), (5000, "10.00", 500)])
    without_lines = make_expense()
    rows = {row.id: (row.base, row.vat) for row in listed().rows}
    assert rows == {split.id: (15000, 2600), without_lines.id: (0, 0)}
    shown = run("expense.expense.get", {"id": str(split.id)})
    assert (shown.base, shown.vat) == (15000, 2600)


def test_the_list_reads_the_amounts_in_as_many_queries_however_many_rows():
    def queries(added: int) -> int:
        for _ in range(added):
            make_expense(lines=[(10000, "21.00", 2100), (100, "10.00", 10)])
        with CaptureQueriesContext(connections[current_alias()]) as read:
            listed()
        return len(read)

    queries(1)
    assert queries(5) == queries(1)


def test_the_list_searches_the_supplier_its_tax_id_and_the_number():
    iberdrola = make_expense(supplier_name="Iberdrola", supplier_tax_id="A95758389", number="F-12")
    make_expense(supplier_name="Bar Pepe")
    for search in ("iberdr", "a9575", "f-12"):
        assert [row.id for row in listed(search=search).rows] == [iberdrola.id], search


def test_the_list_filters_by_status_kind_category_payment_supplier_and_dates():
    from apps.expense.models import Supplier

    supplier = Supplier.objects.create(name="Iberdrola", tax_id="A95758389")
    wanted = make_expense(
        status="confirmed", kind="receipt", category="rent", paid=True, supplier=supplier, issue_date=dt.date(2026, 3, 1)
    )
    make_expense(status="to_review", issue_date=dt.date(2026, 3, 1))
    make_expense(status="confirmed", kind="receipt", category="rent", paid=True, issue_date=dt.date(2026, 5, 1))
    found = listed(
        status="confirmed",
        kind="receipt",
        category="rent",
        paid=True,
        supplier_id=str(supplier.id),
        date_from="2026-03-01",
        date_to="2026-03-31",
    )
    assert [row.id for row in found.rows] == [wanted.id]


def test_the_same_invoice_twice_marks_the_one_to_review_never_the_confirmed_one():
    one = ready_to_confirm(number="f-2026-12", status="confirmed")
    other = ready_to_confirm(number="F-2026-12")
    elsewhere = ready_to_confirm(number="F-2026-12", issue_date=dt.date(2025, 3, 14))
    flags = {row.id: row.possible_duplicate for row in listed().rows}
    assert flags == {one.id: False, other.id: True, elsewhere.id: False}
    confirmed = run("expense.expense.get", {"id": str(one.id)})
    assert (confirmed.possible_duplicate, confirmed.duplicates) == (False, [])


def test_a_receipt_without_number_is_a_duplicate_by_supplier_day_and_total():
    kiosk = {"kind": "receipt", "supplier_name": "Kiosk", "issue_date": dt.date(2026, 3, 1), "total": 350}
    one = make_expense(**kiosk)
    other = make_expense(**kiosk)
    dearer = make_expense(**{**kiosk, "total": 351})
    flags = {row.id: row.possible_duplicate for row in listed().rows}
    assert flags == {one.id: True, other.id: True, dearer.id: False}


def test_an_expense_being_read_is_nobodys_duplicate():
    ready_to_confirm(number="F-1")
    make_expense(status="reading", supplier_name="Iberdrola", supplier_tax_id="A95758389", number="F-1",
                 issue_date=dt.date(2026, 3, 14))  # fmt: skip
    assert not any(row.possible_duplicate for row in listed().rows)


def test_one_expense_comes_whole_with_the_ones_it_may_duplicate():
    from apps.expense.models import Supplier

    supplier = Supplier.objects.create(name="Iberdrola", tax_id="A95758389")
    earlier = ready_to_confirm(status="confirmed", supplier=supplier, registry_year=2026, registry_number=1)
    expense = ready_to_confirm(lines=[(10000, "21.00", 2100), (2000, "10.00", 200)], withholding_rate="15.00",
                               withholding_amount=1500)  # fmt: skip
    got = run("expense.expense.get", {"id": str(expense.id)})
    assert [(line.base, line.rate, line.tax) for line in got.vat_breakdown] == [(10000, 21, 2100), (2000, 10, 200)]
    assert (got.withholding_rate, got.withholding_amount) == (15, 1500)
    assert [duplicate.id for duplicate in got.duplicates] == [earlier.id]
    assert got.document.model_dump() == {"name": "x.pdf", "content_type": "application/pdf", "size": 10}
    assert run("expense.expense.get", {"id": str(earlier.id)}).supplier.name == "Iberdrola"


def test_an_expense_that_is_gone_is_not_found():
    with pytest.raises(NotFound):
        run("expense.expense.get", {"id": "01938f1e-0000-7000-8000-000000000001"})


def test_the_document_of_an_expense_is_read_by_whoever_sees_the_expenses():
    expense = make_expense(file_key="expense/a.pdf", file_name="bill.pdf", file_size=len(PDF))
    keep_file("expense/a.pdf")
    described = run("expense.expense.file", {"id": str(expense.id)})
    assert (described.name, described.content_type, described.size) == ("bill.pdf", "application/pdf", len(PDF))
    with pytest.raises(PermissionDenied):
        run("expense.expense.file", {"id": str(expense.id)}, ctx_for("hub_employee"))


def test_the_accountant_reads_the_expenses_and_the_employee_does_not():
    make_expense()
    assert listed().total == 1
    assert run("expense.expense.list", {}, ctx_for("hub_accountant")).total == 1
    with pytest.raises(PermissionDenied):
        run("expense.expense.list", {}, ctx_for("hub_employee"))


def test_the_list_fits_in_a_live_result():
    for index in range(100):
        make_expense(supplier_name=f"Supplier with a long name {index}", number=f"F-{index}")
    assert len(json.dumps(listed(limit=100).model_dump(mode="json"))) < 256 * 1024


def test_a_document_read_with_no_invoice_datum_is_marked_and_listed_alone():
    from apps.expense.models import Expense

    nothing = make_expense()
    failed = make_expense(reading_failure=Expense.Failure.UNREADABLE)
    reading = make_expense(status=Expense.Status.READING)
    named = make_expense(supplier_name="Notaría Pérez")
    with_line = make_expense(lines=[(10000, "21.00", 2100)])
    assert {row.id: row.no_data for row in listed().rows} == {
        nothing.id: True,
        failed.id: False,
        reading.id: False,
        named.id: False,
        with_line.id: False,
    }
    assert [row.id for row in listed(no_data=True).rows] == [nothing.id]
    assert {row.id for row in listed(no_data=False).rows} == {failed.id, reading.id, named.id, with_line.id}
    assert run("expense.expense.get", {"id": str(nothing.id)}).no_data is True
    assert run("expense.expense.get", {"id": str(named.id)}).no_data is False


@pytest.mark.parametrize(
    "datum",
    [
        {"supplier_tax_id": "A95758389"},
        {"number": "F-1"},
        {"issue_date": dt.date(2026, 3, 14)},
        {"total": 12100},
        {"category": "supplies"},
    ],
)
def test_any_datum_the_reading_brings_takes_the_mark_away(datum):
    expense = make_expense(**datum)
    assert run("expense.expense.get", {"id": str(expense.id)}).no_data is False
    assert listed(no_data=True).rows == []


def test_an_expense_says_the_bank_charge_that_paid_it():
    from apps.expense.tests.conftest import make_charge

    expense = make_expense(total=12100, paid=True)
    make_charge(date=dt.date(2026, 10, 3), description="RECIBO IBERDROLA", amount=12100, expense=expense)
    shown = run("expense.expense.get", {"id": str(expense.id)})
    assert (shown.bank_charge.date, shown.bank_charge.description) == (dt.date(2026, 10, 3), "RECIBO IBERDROLA")
    assert run("expense.expense.get", {"id": str(make_expense().id)}).bank_charge is None


def test_an_expense_is_named_by_its_supplier_or_by_its_file_while_there_is_none():
    make_expense(supplier_name="Makro", file_name="a.pdf", number="1")
    make_expense(file_name="b.pdf", number="2")
    rows = run("expense.expense.list", {"sort": "number", "dir": "asc"}).rows
    assert [row.title for row in rows] == ["Makro", "b.pdf"]
