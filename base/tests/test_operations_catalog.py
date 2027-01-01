"""The catalogue of operations (``base.operations_catalog``): what each file says, from the operations' own contracts."""

import json
from pathlib import Path

import pytest
from django.conf import settings
from django.utils.functional import lazy
from django.utils.translation import get_language, override
from live.operations import Operation, registry
from ninja import Schema
from pydantic import Field

from base.operation_call import CLIENT
from base.operation_description import description_of
from base.operations_catalog import INDEX, OperationsCatalogError, build_catalog, write_catalog


@pytest.fixture(scope="module")
def catalog() -> dict[str, dict]:
    return build_catalog()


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
    return build_catalog()["demo.json"][op.name]


def test_every_registered_operation_is_in_the_file_of_its_app(catalog):
    files = {name: document for name, document in catalog.items() if name != INDEX}
    assert {op["name"] for document in files.values() for op in document.values()} == set(registry)
    assert all(name.split(".")[0] == file.removesuffix(".json") for file, ops in files.items() for name in ops)
    assert "base.json" in files


def test_an_operation_says_its_contract(catalog):
    op = catalog["appointment.json"]["appointment.appointment.create"]
    assert set(op) == {"name", "kind", "permission", "route", "description", "input", "output", "tasks"}
    assert (op["kind"], op["permission"]) == ("command", registry[op["name"]].permission)
    assert op["route"] == {"method": "post", "path": "/api/appointment/appointments"}
    assert op["input"]["required"] == ["services", "start"]
    assert op["input"]["properties"]["notes"]["maxLength"] == 2000
    assert op["input"]["properties"]["notes"]["default"] == ""
    assert op["input"]["properties"]["services"]["description"]
    assert "service_id" in op["input"]["$defs"]["ServiceRefIn"]["properties"]


def test_what_the_server_makes_is_only_in_the_output(catalog):
    op = catalog["appointment.json"]["appointment.appointment.create"]
    made = {"id", "number"}
    assert made <= set(op["output"]["properties"])
    assert not made & set(op["input"]["properties"])


def test_every_route_the_browser_calls_is_in_the_catalogue(catalog):
    known = json.loads((Path(settings.BASE_DIR) / "frontend/generated/operations.json").read_text())
    ours = {name: op["route"] for ops in catalog.values() for name, op in ops.items() if "route" in op}
    assert {name: (route, ours.get(name)) for name, route in known.items() if ours.get(name) != route} == {}


def test_the_browser_can_call_every_operation_with_a_route(catalog):
    known = json.loads((Path(settings.BASE_DIR) / "frontend/generated/operations.json").read_text())
    routed = {name for file, ops in catalog.items() if file != INDEX for name, op in ops.items() if op["route"]}
    assert routed - set(known) == set()


def test_an_operation_without_a_route_says_so(monkeypatch):
    assert entry(monkeypatch, declared())["route"] is None


def test_an_operation_says_the_tasks_of_the_workbooks_it_takes_part_in(catalog):
    tasks = catalog["appointment.json"]["appointment.appointment.confirm"]["tasks"]
    assert {"id": "APPOINTMENT-F03", "title": "Confirm a pending appointment"} in tasks


def test_an_operation_no_task_uses_says_none(monkeypatch):
    assert entry(monkeypatch, declared())["tasks"] == []


def test_an_operation_is_told_in_its_own_words_without_how_the_api_s_documentation_calls_it(catalog):
    entries = [one for name, document in catalog.items() if name != INDEX for one in document.values()]
    assert {one["name"] for one in entries if one["description"] != description_of(registry[one["name"]])} == set()
    assert CLIENT not in json.dumps(catalog)


def test_the_index_groups_each_app_by_entity(catalog):
    assert set(catalog[INDEX]) == {file.removesuffix(".json") for file in catalog} - {"index"}
    appointment = catalog[INDEX]["appointment"]["appointment"]
    assert "create" in appointment["writes"]
    assert "list" in appointment["reads"]
    assert "create" not in appointment["reads"] + appointment["without_route"]
    assert "find" in catalog[INDEX]["appointment"]["customer"]["without_route"]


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
    assert build_catalog()[INDEX]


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


def test_two_runs_write_the_same_files(tmp_path):
    first = write_catalog(tmp_path / "first")
    assert write_catalog(tmp_path / "second") == first
    written = {path.name: path.read_bytes() for path in (tmp_path / "first").iterdir()}
    assert written == {path.name: path.read_bytes() for path in (tmp_path / "second").iterdir()}
    assert first.operations == len(registry)
    assert first.apps == len(written) - 1
    assert first.total_bytes == sum(map(len, written.values()))
    assert (first.largest_file, first.largest_bytes) == max(
        ((name, len(content)) for name, content in written.items()), key=lambda file: file[1]
    )
    for content in written.values():
        text = content.decode()
        assert text == json.dumps(json.loads(text), ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def test_nothing_is_written_when_an_operation_cannot_be_described(monkeypatch, tmp_path):
    class MarkedIn(Schema):
        name: str = Field(json_schema_extra={"mark": object()})

    monkeypatch.setitem(registry, "demo.thing.rename", declared(input=MarkedIn))
    with pytest.raises(OperationsCatalogError):
        write_catalog(tmp_path / "operations")
    assert not (tmp_path / "operations").exists()
