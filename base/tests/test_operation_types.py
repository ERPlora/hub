"""The TypeScript types of the API's operations, written from the OpenAPI document (``base.operation_types``)."""

import json
import re
from decimal import Decimal

import pytest
from live.live_registry import live_registry
from live.operations import Operation, registry
from ninja import Router, Schema

from base import workbook_tasks
from base.operation_types import FOLDER, HEADER, Call, api_types, is_hand_written, render, routed, without_route
from base.public_door import entry_of, pages
from config.api import build_api

REPO = FOLDER.parents[2]


def ref(name: str) -> dict:
    return {"$ref": f"#/components/schemas/{name}"}


def types_of(properties: dict, required: tuple = ()) -> list[str]:
    """The lines of the fields of one schema a command takes."""
    given = {"type": "object", "properties": properties, "required": list(required)}
    components = {"shop.GivenIn": given, "shop.Out": {"type": "object"}}
    written = render("shop", components, {"shop.a.b": Call(ref("shop.Out"), "shop.GivenIn")})
    block = written.split("export interface GivenIn {\n")[1].split("\n}")[0]
    return [line.strip() for line in block.splitlines()]


@pytest.mark.parametrize(
    ("schema", "written"),
    [
        ({"type": "string", "format": "date"}, "string"),
        ({"type": "integer"}, "number"),
        ({"type": "number"}, "number"),
        ({"type": "boolean"}, "boolean"),
        ({"type": "string", "enum": ["open", "it's"]}, "'open' | 'it\\'s'"),
        ({"type": "integer", "enum": [50, 100]}, "50 | 100"),
        ({"type": "string", "const": ""}, "''"),
        ({"const": True}, "true"),
        ({"anyOf": [{"type": "string"}, {"type": "null"}]}, "string | null"),
        ({"anyOf": [{"type": "string", "format": "uuid"}, {"type": "string"}]}, "string"),
        ({"type": "array", "items": {"type": "string"}}, "string[]"),
        ({"type": "array", "items": {"enum": ["a", "b"]}}, "('a' | 'b')[]"),
        ({"type": "array"}, "unknown[]"),
        (
            {"type": "array", "items": {"anyOf": [{"type": "string"}, {"type": "object", "additionalProperties": True}]}},
            "(string | Record<string, unknown>)[]",
        ),
        ({"type": "array", "items": {"anyOf": [{"type": "string"}, {"type": "string", "format": "uuid"}]}}, "string[]"),
        ({"type": "array", "items": {"allOf": [{"enum": ["a", "b"]}]}}, "('a' | 'b')[]"),
        ({"type": "array", "items": {"anyOf": [{"enum": ["a", "b"]}]}}, "('a' | 'b')[]"),
        ({"type": "array", "items": {"enum": ["a | b"]}}, "'a | b'[]"),
        ({"type": "array", "items": {"type": "object", "additionalProperties": True}}, "Record<string, unknown>[]"),
        ({"type": "array", "items": {"type": "object", "properties": {"x": {"type": "string"}}}}, "{ x?: string }[]"),
        ({"allOf": [{"enum": ["a", "b"]}, ref("shop.Out")]}, "('a' | 'b') & Out"),
        ({"type": "array", "prefixItems": [{"type": "string"}, {"type": "integer"}]}, "[string, number]"),
        ({"type": "object", "additionalProperties": {"type": "integer"}}, "Record<string, number>"),
        ({"type": "object", "additionalProperties": True}, "Record<string, unknown>"),
        ({"type": "object", "patternProperties": {"^a$": {"type": "integer"}}}, "Record<string, number>"),
        ({"type": "object", "properties": {"x": {"type": "string"}}}, "{ x?: string }"),
        ({"allOf": [ref("shop.Out")]}, "Out"),
        ({"description": ""}, "unknown"),
    ],
)
def test_each_shape_of_json_schema_is_written_as_its_type(schema, written):
    assert types_of({"f": schema}, ("f",)) == [f"f: {written};"]


def test_a_shape_it_does_not_know_fails_instead_of_being_written_as_anything():
    with pytest.raises(ValueError, match="'type': 'tuple'"):
        types_of({"f": {"type": "tuple"}})


def test_a_field_with_a_default_may_be_left_out_of_what_is_sent():
    assert types_of({"a": {"type": "string"}, "b": {"type": "string", "default": ""}}, ("a",)) == ["a: string;", "b?: string;"]


def test_a_field_says_its_description_and_a_closing_mark_in_it_closes_nothing():
    assert types_of({"a": {"type": "string", "description": "The */ code."}}, ("a",)) == ["/** The *\\/ code. */", "a: string;"]


def test_a_name_that_is_no_identifier_goes_in_quotes():
    assert types_of({"a-b": {"type": "string"}}, ("a-b",)) == ["'a-b': string;"]


def test_an_answer_carries_every_field_also_those_with_a_default():
    answer = {"type": "object", "properties": {"id": {"type": "string"}, "note": {"type": "string", "default": ""}}, "required": ["id"]}
    written = render("shop", {"shop.Out": answer}, {"shop.a.b": Call(ref("shop.Out"))})
    assert "export interface Out {\n  id: string;\n  note: string;\n}\n" in written


def test_an_answer_kept_without_its_nulls_may_come_without_them():
    nullable = {"anyOf": [{"type": "string"}, {"type": "null"}], "default": None}
    step = {"type": "object", "properties": {"id": {"type": "string"}, "note": nullable, "hours": {"type": "integer", "default": 72}}}
    step |= {"required": ["id"], "nulls_left_out": True}
    written = render("shop", {"shop.Out": step}, {"shop.a.b": Call(ref("shop.Out"))})
    assert "export interface Out {\n  id: string;\n  note?: string | null;\n  hours: number;\n}\n" in written


def test_a_schema_both_sent_and_answered_is_written_once_for_each_when_they_differ():
    theme = {"type": "object", "properties": {"mode": {"type": "string", "default": "light"}}}
    fixed = {"type": "object", "properties": {"id": {"type": "string"}}, "required": ["id"]}
    page = {"type": "object", "properties": {"theme": ref("shop.Theme"), "at": ref("shop.Fixed")}, "required": ["theme", "at"]}
    components = {"shop.Theme": theme, "shop.Page": page, "shop.Fixed": fixed}
    written = render("shop", components, {"shop.page.set": Call(ref("shop.Page"), "shop.Page")})
    assert "export interface Page {\n  theme: Theme;\n  at: Fixed;\n}\n" in written
    assert "export interface PageGiven {\n  theme: ThemeGiven;\n  at: Fixed;\n}\n" in written
    assert "export interface Theme {\n  mode: string;\n}\n" in written
    assert "export interface ThemeGiven {\n  mode?: string;\n}\n" in written
    assert written.count("interface Fixed") == 1
    assert "'shop.page.set': { input: PageGiven; output: Page };" in written


def test_the_operations_of_the_app_join_the_sdk_with_what_each_is_for():
    calls = {
        "shop.b.list": Call(ref("shop.Out"), said="Lists them."),
        "shop.a.add": Call(ref("shop.Out")),
        "bar.x.y": Call(ref("shop.Out")),
    }
    assert render("shop", {"shop.Out": {"type": "object", "properties": {}}}, calls) == HEADER + (
        "import type {} from '@erplora/ui/sdk';\n\n"
        "export type Out = Record<string, unknown>;\n\n"
        "declare module '@erplora/ui/sdk' {\n"
        "  interface Operations {\n"
        "    'shop.a.add': { input: Record<string, never>; output: Out };\n"
        "    /** Lists them. */\n"
        "    'shop.b.list': { input: Record<string, never>; output: Out };\n"
        "  }\n"
        "}\n"
    )


def test_a_schema_of_another_app_carries_its_owners_name():
    line = {"type": "object", "properties": {"qr": ref("base.QrOut")}, "required": ["qr"]}
    qr = {"type": "object", "properties": {"svg": {"type": "string"}}, "required": ["svg"]}
    written = render("shop", {"shop.Out": line, "base.QrOut": qr}, {"shop.a.b": Call(ref("shop.Out"))})
    assert "export interface Out {\n  qr: BaseQrOut;\n}\n" in written
    assert "export interface BaseQrOut {\n  svg: string;\n}\n" in written


def test_a_schema_that_is_no_object_is_written_as_a_type():
    level = {"type": "string", "enum": ["normal", "deep"], "description": "How much it thinks."}
    written = render("shop", {"shop.Level": level}, {"shop.a.b": Call(ref("shop.Level"))})
    assert "/** How much it thinks. */\nexport type Level = 'normal' | 'deep';\n" in written


@pytest.mark.parametrize(
    "path",
    ["apps/shop/frontend/operations.ts", "apps/shop/frontend/operations/items.ts", "base/frontend/operations/items.ts",
     "base/frontend/operations-home.ts", "frontend/sdk-types.ts"],
)
def test_an_app_with_types_written_by_hand_is_left_to_them(tmp_path, path):
    file = tmp_path / path
    file.parent.mkdir(parents=True)
    file.write_text("declare module '@erplora/ui/sdk' {\n  interface Operations {\n    'shop.item.list': {};\n  }\n}\n")
    assert is_hand_written("shop", tmp_path)
    assert not is_hand_written("sho", tmp_path)


@pytest.fixture(scope="module")
def every_type() -> str:
    return "\n".join(api_types(REPO, every=True).values())


def declared(source: str) -> set[str]:
    """The operations a TypeScript module adds to the SDK's map."""
    blocks = re.findall(r"^declare module ['\"]@erplora/ui/sdk['\"] \{\n(.*?)^\}", source, re.S | re.M)
    return {name for block in blocks for name in re.findall(r"^\s+['\"](\w+\.\w+\.\w+)['\"]: \{", block, re.M)}


def test_every_operation_a_page_may_call_has_its_types(every_type):
    """The ones declared by hand, every route of the API, every live query and every operation of the public door."""
    sources = [path for folder in ("apps", "base", "frontend") for path in (REPO / folder).rglob("*.ts")]
    by_hand = set().union(*(declared(path.read_text()) for path in sources if not path.name.endswith(".test.ts")))
    routes = set(json.loads((REPO / "frontend/generated/operations.json").read_text()))
    live = {name for name in registry if live_registry.is_subscribable(name)}
    public = {name for name, op in registry.items() if entry_of(op, pages().values())}
    assert by_hand and routes and live - routes and public - routes
    assert (by_hand | routes | live | public) - declared(every_type) == set()


class WeighedIn(Schema):
    kilos: Decimal


class WeighedOut(Schema):
    kilos: Decimal
    note: str = ""


class NothingIn(Schema):
    pass


def without_a_route(given: type[Schema], answer: type[Schema]) -> Operation:
    """A live query of those schemas."""
    return Operation(name="base.a.b", kind="query", permission="base.view", input=given, output=answer, expose_api=False,
                     ai=None, fn=lambda ctx, data: None)


def test_a_decimal_is_sent_as_a_number_or_its_text_and_answered_as_text():
    components = {}
    written = render("base", components, {"base.a.b": without_route(without_a_route(WeighedIn, WeighedOut), components)})
    assert "export interface WeighedIn {\n  kilos: number | string;\n}\n" in written
    assert "export interface WeighedOut {\n  kilos: string;\n  note: string;\n}\n" in written


def test_an_operation_that_takes_nothing_admits_nothing_with_a_route_or_without_one(monkeypatch):
    nothing = without_a_route(NothingIn, WeighedOut)
    monkeypatch.setitem(registry, "base.a.b", nothing)
    routes = Router()

    @routes.post("/b", operation_id="base.a.b", response=WeighedOut)
    def b(request, payload: NothingIn):
        return None

    api = build_api(urls_namespace="test-operation-types")
    api.add_router("", routes)
    document = api.get_openapi_schema(path_prefix="")
    assert document["paths"]["/b"]["post"]["requestBody"]
    line = "'base.a.b': { input: Record<string, never>; output: WeighedOut };"
    components = {}
    assert line in render("base", components, {"base.a.b": without_route(nothing, components)})
    assert line in render("base", document["components"]["schemas"], routed(document))


def test_the_manual_is_not_in_the_types(monkeypatch):
    """A change of a WORKBOOK changes what the API's documentation says of a route, never the types of the pages."""
    before = api_types(REPO, every=True)
    monkeypatch.setattr(workbook_tasks, "tasks_of", lambda name: [{"id": "SHOP-F99", "title": "Another task"}])
    assert api_types(REPO, every=True) == before
    assert "In the manual" not in "".join(before.values())


def test_an_operation_that_takes_any_field_keeps_its_open_type():
    taken = {"shop.OpenIn": {"type": "object", "additionalProperties": True}, "shop.Out": {"type": "object"}}
    written = render("shop", taken, {"shop.a.b": Call(ref("shop.Out"), "shop.OpenIn")})
    assert "'shop.a.b': { input: OpenIn;" in written


def test_two_different_schemas_of_one_name_fail_by_their_name():
    components = {}
    without_route(without_a_route(NothingIn, WeighedOut), components)
    assert without_route(without_a_route(NothingIn, WeighedOut), components).answer == ref("base.WeighedOut")
    with pytest.raises(ValueError, match="base.WeighedOut"):
        without_route(without_a_route(WeighedOut, WeighedOut), {})


def test_an_operation_no_page_may_call_has_none():
    assert "'attendance.record.review_stale'" not in api_types(REPO)["attendance"]


def test_the_types_in_the_repository_are_what_the_command_writes():
    """After a change of the schemas or the routes of an operation: ``uv run pnpm gen:operation-types``."""
    committed = {path.stem: path.read_text() for path in FOLDER.glob("*.ts")}
    expected = api_types(REPO)
    assert sorted(committed) == sorted(expected)
    stale = [app for app, text in expected.items() if committed[app] != text]
    assert stale == [], f"out of step: {stale}. Run `uv run pnpm gen:operation-types`"
