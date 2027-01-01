"""The expenses' folder Files shows (EXPENSE-F14): a folder per year with «Received invoices» and «Receipts», each
confirmed expense's document named by its date, supplier and number, read through ``expense.expense.file``."""

import datetime as dt

import pytest
from django.utils import translation
from live.errors import NotFound, PermissionDenied

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_expense, ready_to_confirm, run

pytestmark = HUB_DB


def folder(path="", ctx=None):
    return run("expense.folder.list", {"folder": path}, ctx)


def test_a_folder_per_year_of_the_confirmed_expenses_with_their_kinds():
    ready_to_confirm(status="confirmed", issue_date=dt.date(2026, 3, 14))
    make_expense(status="confirmed", kind="receipt", supplier_name="Kiosk", issue_date=dt.date(2025, 6, 1), total=350)
    ready_to_confirm(issue_date=dt.date(2024, 1, 1))
    tree = folder().model_dump()["folders"]
    assert tree == [
        {"path": "2026", "name": "2026", "children": [{"path": "2026/invoices", "name": "Received invoices", "children": []}]},
        {"path": "2025", "name": "2025", "children": [{"path": "2025/receipts", "name": "Receipts", "children": []}]},
    ]
    assert folder().files == []


def test_the_folders_are_named_in_the_callers_language():
    ready_to_confirm(status="confirmed")
    with translation.override("es"):
        [year] = folder(ctx=ctx_for(language="es")).folders
    assert year.children[0].name == "Facturas recibidas"


def test_each_document_is_named_by_its_date_supplier_and_number_and_opens_its_expense():
    expense = ready_to_confirm(status="confirmed", number="F/2026/12", file_key="expense/a.pdf", file_size=2048)
    [shown] = folder("2026/invoices").files
    assert shown.model_dump(exclude={"modified"}) == {
        "path": f"2026/invoices/{expense.id}.pdf",
        "name": "2026-03-14 Iberdrola F-2026-12.pdf",
        "size": 2048,
        "content_type": "application/pdf",
        "preview": "pdf",
        "opens": f"/expense/expenses/{expense.id}",
        "read": {"operation": "expense.expense.file", "params": {"id": str(expense.id)}},
    }


def test_a_document_downloads_with_the_name_it_has_in_the_folder():
    expense = ready_to_confirm(
        status="confirmed", supplier_name="Hornos San Vicente, S.L.", number="", file_key="expense/a.pdf"
    )
    [shown] = folder("2026/invoices").files
    downloaded = run("expense.expense.file", {"id": str(expense.id), "content": False})
    assert shown.name == downloaded.name == "2026-03-14 Hornos San Vicente, S.L.pdf"


def test_a_folder_that_is_not_there_is_not_found():
    for path in ("2019", "2026/other", "../files", "2026/invoices/x"):
        with pytest.raises(NotFound):
            folder(path)


def test_whoever_does_not_see_the_expenses_does_not_see_their_folder():
    with pytest.raises(PermissionDenied):
        folder(ctx=ctx_for("hub_employee"))
