"""The folder an app shows in Files, read only (BASE-F136): an app declares it on its LiveAppConfig (``files_folder``),
Files lists it beside the business's own folders only to whoever may see that app's records, and its content comes from
the app's own query, with nothing to upload, rename, move or delete there."""

import datetime as dt
from types import SimpleNamespace

import pytest
from django.apps import apps
from live.context import OperationContext
from live.errors import NotFound
from live.operations import get

from apps.expense.tests.conftest import ready_to_confirm
from base.files import app_folders
from base.permissions import permissions_of_role
from base.tenancy.tests.business import HUB_DB, A, in_business_a

pytestmark = [HUB_DB, pytest.mark.usefixtures("in_business_a", "hub_files")]
__all__ = ["in_business_a"]


@pytest.fixture
def hub_files(settings):
    from django.core.files.storage import storages

    settings.STORAGES = {**settings.STORAGES, "hub_files": {"BACKEND": "django.core.files.storage.InMemoryStorage"}}
    storages._storages.pop("hub_files", None)
    yield
    storages._storages.pop("hub_files", None)


def files(role="hub_admin", language="en", **data):
    ctx = OperationContext(scope=A, actor="tester", permissions=permissions_of_role(role), language=language)
    op = get("base.file.list")
    return op(ctx, op.input.model_validate(data)).model_dump()


def test_files_lists_the_folders_the_apps_show_to_whoever_sees_their_records():
    assert files()["app_folders"] == [{"app": "expense", "name": "Expenses", "opens": "Open the expense"}]
    assert files("hub_employee")["app_folders"] == []


def test_an_apps_folder_says_what_opens_a_records_screen_in_the_persons_language():
    assert files(language="es")["app_folders"] == [{"app": "expense", "name": "Gastos", "opens": "Abrir el gasto"}]


def test_an_apps_folder_is_its_own_querys_content_and_nothing_can_be_changed_in_it():
    expense = ready_to_confirm(status="confirmed", issue_date=dt.date(2026, 3, 14))
    listed = files(shown_by="expense", folder="2026/invoices")
    assert (listed["app"], listed["folder"], listed["can"]) == ("expense", "2026/invoices", {"upload": False, "delete": False})
    assert listed["crumbs"] == [{"path": "2026", "name": "2026"}, {"path": "2026/invoices", "name": "Received invoices"}]
    [document] = listed["files"]
    assert document["read"] == {"operation": "expense.expense.file", "params": {"id": str(expense.id)}}
    assert document["opens"] == f"/expense/expenses/{expense.id}"
    assert listed["space"]["used_bytes"] >= 0


def test_the_business_s_own_files_open_no_record():
    listed = files()
    assert (listed["app"], listed["files"]) == ("", [])


def test_an_app_that_shows_no_folder_or_is_not_the_callers_has_none():
    for role, app in (("hub_admin", "demo"), ("hub_admin", "nothing"), ("hub_employee", "expense")):
        with pytest.raises(NotFound):
            files(role, shown_by=app)


def test_a_declaration_names_a_query_of_its_own_app_that_takes_a_folder():
    good = apps.get_app_config("expense")
    assert app_folders.errors([good]) == []
    wrong = SimpleNamespace(
        label="expense", files_folder={"name": "", "list": "expense.expense.confirm", "permission": "demo.view"}
    )
    problems = {error.msg for error in app_folders.errors([wrong])}
    assert {error.id for error in app_folders.errors([wrong])} == {"base.E024"}
    assert problems == {
        "expense's files_folder has no name.",
        "expense's files_folder does not say what opens the record of a file.",
        "expense's files_folder lists with 'expense.expense.confirm', which is no query of its own taking a folder.",
        "expense's files_folder is seen with 'demo.view', which is not one of its permissions.",
    }
