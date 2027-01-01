"""The catalogue of operations (``base.operations_catalog``): what it says of each app's, from the operations' own
contracts."""

import json

import pytest
from django.utils.functional import lazy
from django.utils.translation import get_language, override
from live.operations import Operation, registry
from ninja import Schema
from pydantic import Field

from base import api_docs, operations_catalog
from base.operation_call import CLIENT
from base.operation_description import description_of
from base.operations_catalog import OperationsCatalogError, contracts_by_app


@pytest.fixture(scope="module")
def catalog() -> dict[str, dict]:
    return dict(contracts_by_app())


class DocumentedIn(Schema):
    """Rename a thing."""

    name: str = Field(max_length=5, description="What people call it.")


class BareIn(Schema):
    name: str = "thing"


class ThingOut(Schema):
    id: int


def declared(*, input=BareIn, output=ThingOut, doc: str | None = None) -> Operation:
    def fn(ctx, data):
        raise AssertionError("the catalogue runs no operation")

    fn.__doc__ = doc
    return Operation(
        name="demo.thing.rename", kind="command", permission="demo.edit", input=input, output=output,
        expose_api=False, ai=None, fn=fn,
    )


def entry(monkeypatch, op: Operation) -> dict:
    """What the catalogue says of ``op`` when it is the only operation registered."""
    for name in list(registry):
        monkeypatch.delitem(registry, name)
    monkeypatch.setitem(registry, op.name, op)
    return dict(contracts_by_app())["demo"][op.name]


def test_the_contracts_are_worked_out_one_app_at_a_time(monkeypatch):
    said = []
    contract = operations_catalog._contract
    monkeypatch.setattr(operations_catalog, "_contract", lambda op: said.append(op.name) or contract(op))
    apps = contracts_by_app()
    app, first = next(apps)
    assert said == list(first)
    assert {name.split(".")[0] for name in said} == {app}
    assert [app, *(other for other, _ in apps)] == sorted({op.app_label for op in registry.values()})
    assert len(said) == len(registry)


def test_every_registered_operation_is_in_its_app(catalog):
    assert {op["name"] for ops in catalog.values() for op in ops.values()} == set(registry)
    assert all(name.split(".")[0] == app for app, ops in catalog.items() for name in ops)
    assert "base" in catalog


def test_an_operation_says_its_contract(catalog):
    op = catalog["appointment"]["appointment.appointment.create"]
    assert set(op) == {"name", "kind", "permission", "route", "description", "input", "output", "tasks"}
    assert (op["kind"], op["permission"]) == ("command", registry[op["name"]].permission)
    assert op["route"] == {"method": "post", "path": "/api/appointment/appointments"}
    assert op["input"]["required"] == ["services", "start"]
    assert op["input"]["properties"]["notes"]["maxLength"] == 2000
    assert op["input"]["properties"]["notes"]["default"] == ""
    assert op["input"]["properties"]["services"]["description"]
    assert "service_id" in op["input"]["$defs"]["ServiceRefIn"]["properties"]


def test_what_the_server_makes_is_only_in_the_output(catalog):
    op = catalog["appointment"]["appointment.appointment.create"]
    made = {"id", "number"}
    assert made <= set(op["output"]["properties"])
    assert not made & set(op["input"]["properties"])


def test_an_operation_without_a_route_says_so(monkeypatch):
    assert entry(monkeypatch, declared())["route"] is None


def test_an_operation_says_the_tasks_of_the_workbooks_it_takes_part_in(catalog):
    tasks = catalog["appointment"]["appointment.appointment.confirm"]["tasks"]
    assert {"id": "APPOINTMENT-F03", "title": "Confirm a pending appointment"} in tasks


def test_an_operation_no_task_uses_says_none(monkeypatch):
    assert entry(monkeypatch, declared())["tasks"] == []


def test_an_operation_is_told_in_its_own_words_without_how_the_api_s_documentation_calls_it(catalog):
    entries = [one for document in catalog.values() for one in document.values()]
    assert {one["name"] for one in entries if one["description"] != description_of(registry[one["name"]])} == set()
    assert CLIENT not in json.dumps(catalog)


def test_the_routes_are_those_of_the_api_document_the_process_already_keeps(monkeypatch):
    from config.api import api

    api_docs.routes()
    worked_out = []
    monkeypatch.setattr(api, "get_openapi_schema", lambda *args, **kwargs: worked_out.append(True))
    assert dict(contracts_by_app())["appointment"]["appointment.customer.find"]["route"] is None
    assert worked_out == []


def test_the_description_is_the_docstring_of_the_function(monkeypatch):
    op = declared(input=DocumentedIn, doc="Rename it.\n\n        And tell everyone.\n        ")
    assert entry(monkeypatch, op)["description"] == "Rename it.\n\nAnd tell everyone."


def test_without_a_docstring_the_description_is_the_inputs(monkeypatch):
    assert entry(monkeypatch, declared(input=DocumentedIn))["description"] == "Rename a thing."


def test_without_any_docstring_the_description_is_empty(monkeypatch):
    assert entry(monkeypatch, declared())["description"] == ""


def test_the_assistants_declaration_is_never_read(monkeypatch):
    def guarded(self, name):
        assert name not in {"ai", "ai_spec", "opens_by_default"}, f"the catalogue read Operation.{name}"
        return object.__getattribute__(self, name)

    monkeypatch.setattr(Operation, "__getattribute__", guarded)
    with pytest.raises(AssertionError, match=r"Operation\.ai"):
        _ = declared().ai
    assert dict(contracts_by_app())


def test_a_lazy_text_is_written_in_english(monkeypatch):
    class LazyIn(Schema):
        name: str = Field(description=lazy(get_language, str)())

    with override("es"):
        said = entry(monkeypatch, declared(input=LazyIn))["input"]["properties"]["name"]["description"]
    assert said == "en"


def test_a_schema_json_cannot_say_names_its_operation(monkeypatch):
    class UnsaidOut(Schema):
        model_config = {"arbitrary_types_allowed": True}
        thing: Operation

    with pytest.raises(OperationsCatalogError, match=r"demo\.thing\.rename"):
        entry(monkeypatch, declared(output=UnsaidOut))


def test_a_mark_json_cannot_write_names_its_operation(monkeypatch):
    class MarkedIn(Schema):
        name: str = Field(json_schema_extra={"mark": object()})

    with pytest.raises(OperationsCatalogError, match=r"demo\.thing\.rename"):
        entry(monkeypatch, declared(input=MarkedIn))
