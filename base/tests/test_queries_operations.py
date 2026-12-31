"""``base.operation.index`` and ``base.operation.describe``: the catalogue of operations, read by a person's assistant."""

import pytest
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import Hidden, get
from pydantic import ValidationError

from base import activation, operations_told
from base.operations_catalog import write_catalog
from base.queries.app_help import ready_apps
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB


@pytest.fixture(scope="module")
def folder(tmp_path_factory):
    directory = tmp_path_factory.mktemp("catalogue") / "operations"
    write_catalog(directory)
    return directory


@pytest.fixture(autouse=True)
def written(folder, settings):
    settings.OPERATIONS_CATALOG_DIR = folder


DATA = {
    "base.operation.describe": {"app": "sale"},
    "base.operation.words": {"operation": "sale.sale.create"},
}


def ask(name: str, *permissions: str, language: str = "en", **data) -> dict:
    op = get(name)
    ctx = OperationContext(scope=A, actor="ana", permissions=frozenset(permissions or {"base.view_home"}), language=language)
    return op(ctx, op.input(**data)).model_dump(mode="json")


@pytest.mark.parametrize("name", ["base.operation.index", "base.operation.describe", "base.operation.words"])
def test_they_are_reads_of_whoever_sees_the_home_and_no_tool_of_the_server_s_assistant(name):
    op = get(name)
    assert (op.kind, op.permission, op.ai) == ("query", get("base.help.get").permission, Hidden(reason="system"))
    with pytest.raises(PermissionDenied):
        ask(name, "sale.view", **DATA.get(name, {}))


def apps_of(index: str) -> set[str]:
    return {line.split(":")[0] for line in index.split("\n") if line != operations_told.HELP_NOTE}


def test_the_index_has_the_platform_and_the_apps_on_of_the_business(monkeypatch):
    index = ask("base.operation.index")["index"]
    assert {"base", "sale", "reservation"} <= apps_of(index)

    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"reservation"}))

    assert apps_of(ask("base.operation.index")["index"]) == apps_of(index) - {"reservation"}


def test_the_index_marks_the_apps_whose_help_is_ready():
    lines = ask("base.operation.index")["index"].split("\n")
    marked = {line.split(":")[0] for line in lines if line.endswith(" [help]")}
    assert marked == set(ready_apps()) & apps_of("\n".join(lines)) != set()


def test_describe_tells_the_contracts_named():
    told = ask("base.operation.describe", app="appointment", operations=["appointment.appointment.create", "cancell"])
    assert list(told["operations"]) == ["appointment.appointment.create"]
    assert told["notes"] == ["Not an operation of this app: cancell"]


def test_describe_takes_up_to_twenty_names():
    with pytest.raises(ValidationError):
        ask("base.operation.describe", app="sale", operations=["sale.sale.list"] * 21)


def test_the_words_of_an_operation_are_in_the_language_of_the_person():
    said = {
        language: ask("base.operation.words", language=language, operation="inventory.product.create")["fields"]["price"]
        for language in ("es", "en")
    }
    assert (said["es"]["label"], said["en"]["label"], said["es"]["money"]) == ("Precio", "Price", True)


@pytest.mark.parametrize(
    ("operation", "risk"),
    [("inventory.product.delete", "high"), ("customer.customer.delete", "high"), ("inventory.product.create", "normal")],
)
def test_the_words_of_an_operation_say_whether_it_is_dangerous_as_its_app_declares(operation, risk):
    assert ask("base.operation.words", operation=operation)["risk"] == risk


def test_the_words_of_an_operation_say_where_the_amounts_of_its_answer_are():
    assert ask("base.operation.words", operation="service.service.list")["answer"]["rows.price"] == "money"
