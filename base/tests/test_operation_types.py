"""The TypeScript types of the API's operations, written from the OpenAPI document (``base.operation_types``)."""

import pytest

from base.operation_types import FOLDER, HEADER, Call, api_types, is_hand_written, render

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


@pytest.mark.parametrize(
    "operation",
    ["sale.sale.list", "base.app.enable", "expense.expense.statuses", "invoice.public.ticket"],
    ids=["a route", "a route of two statuses", "a live query without a route", "the public door"],
)
def test_every_operation_a_page_may_call_has_its_types(operation):
    written = api_types(REPO, every=True)[operation.split(".")[0]]
    assert f"\n    '{operation}': {{ input: " in written


def test_an_operation_no_page_may_call_has_none():
    assert "'attendance.record.review_stale'" not in api_types(REPO)["attendance"]


def test_the_types_in_the_repository_are_what_the_command_writes():
    """After a change of the schemas or the routes of an operation: ``uv run pnpm gen:operation-types``."""
    committed = {path.stem: path.read_text() for path in FOLDER.glob("*.ts")}
    expected = api_types(REPO)
    assert sorted(committed) == sorted(expected)
    stale = [app for app, text in expected.items() if committed[app] != text]
    assert stale == [], f"out of step: {stale}. Run `uv run pnpm gen:operation-types`"
