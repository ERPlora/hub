"""The TypeScript types of the API's operations, one module per app, written from the OpenAPI document.

``manage.py generate_operation_types`` writes them in ``frontend/generated/operation-types/``: what each operation takes
and answers, in the map the SDK reads (``Operations`` of ``@erplora/ui/sdk``). They are committed, because the image
builds the SPA before it has Django. An app whose types are still written by hand has no module there: the SDK admits
one declaration of each operation.
"""

import json
import re
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

from live.operations import Operation, registry
from live.screens import on_screen
from ninja import Schema
from pydantic.json_schema import JsonSchemaMode, models_json_schema

from base.operation_call import written
from base.operation_description import description_of
from base.public_door import entry_of, pages
from config.openapi import OwnerNamedJsonSchema, schema_owner

ROOT = Path(__file__).resolve().parent.parent
FOLDER = ROOT / "frontend/generated/operation-types"
HEADER = "// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.\n"
HAND_WRITTEN = (
    "apps/*/frontend/operations.ts", "apps/*/frontend/operations/*.ts", "base/frontend/operations-*.ts",
    "base/frontend/operations/*.ts", "frontend/sdk-types.ts",
)
REF = "#/components/schemas/"
SCALARS = {"string": "string", "integer": "number", "number": "number", "boolean": "boolean", "null": "null"}
IDENTIFIER = re.compile(r"[A-Za-z_$][\w$]*")
#: The ending of what is sent of a schema whose answer has other optional fields.
GIVEN = "Given"


def literal(value: object) -> str:
    if isinstance(value, str):
        return "'" + json.dumps(value, ensure_ascii=False)[1:-1].replace('\\"', '"').replace("'", "\\'") + "'"
    return json.dumps(value)


def comment(text: str, indent: str = "") -> str:
    said = " ".join(text.split()).replace("*/", "*\\/")
    return f"{indent}/** {said} */\n" if said else ""


def refs(schema: object) -> Iterator[str]:
    """The names of the components a schema cites, its own fields' included."""
    if isinstance(schema, dict):
        if isinstance(cited := schema.get("$ref"), str):
            yield cited.removeprefix(REF)
        for value in schema.values():
            yield from refs(value)
    elif isinstance(schema, list):
        for value in schema:
            yield from refs(value)


@dataclass(frozen=True)
class Call:
    """What an operation answers, the component it takes its data as, when it takes any, and what it is for."""

    answer: dict
    given: str | None = None
    said: str = ""


class AppTypes:
    """The module of one app: every schema its operations reach, each written once."""

    def __init__(self, app: str, components: dict[str, dict], calls: dict[str, Call]) -> None:
        self.app = app
        self.components = components
        self.calls = {name: call for name, call in calls.items() if name.split(".")[0] == app}
        self.answered = self.reached([call.answer for call in self.calls.values()])
        self.given = self.reached([{"$ref": REF + call.given} for call in self.calls.values() if call.given])
        self.split = {name for name in self.answered & self.given if self.has_optional(name)}

    def reached(self, schemas: list[dict]) -> set[str]:
        found: set[str] = set()
        pending = list(refs(schemas))
        while pending:
            if (name := pending.pop()) not in found:
                found.add(name)
                pending += refs(self.components[name])
        return found

    def has_optional(self, component: str) -> bool:
        """Whether what is sent of it differs from what is answered, in itself or in what it holds."""
        return any(
            set(self.components[name].get("properties", {})) - set(self.components[name].get("required", []))
            for name in self.reached([{"$ref": REF + component}])
        )

    def name(self, component: str, *, sent: bool) -> str:
        owner, _, name = component.partition(".")
        prefix = "" if owner == self.app else "".join(part.capitalize() for part in owner.split("_"))
        return prefix + name + (GIVEN if sent and component in self.split else "")

    def type_of(self, schema: dict, *, sent: bool) -> str:
        mark, members = self.members(schema, sent=sent)
        return mark.join(members)

    def operand(self, schema: dict, *, sent: bool) -> str:
        """Its type as a part of another, a list of it or an ``&``: a union goes in parentheses."""
        mark, members = self.members(schema, sent=sent)
        return f"({mark.join(members)})" if len(members) > 1 else members[0]

    def members(self, schema: dict, *, sent: bool) -> tuple[str, list[str]]:
        """The types it joins, each once, and the mark that joins them; itself alone when it joins none."""
        if "$ref" in schema:
            return "", [self.name(schema["$ref"].removeprefix(REF), sent=sent)]
        if "enum" in schema:
            return " | ", [literal(value) for value in schema["enum"]]
        if "const" in schema:
            return "", [literal(schema["const"])]
        if "allOf" in schema:
            return " & ", list(dict.fromkeys(self.operand(one, sent=sent) for one in schema["allOf"]))
        if joined := schema.get("anyOf") or schema.get("oneOf"):
            nested = [self.members(one, sent=sent) for one in joined]
            types = [one for mark, members in nested for one in ([mark.join(members)] if mark == " & " else members)]
            return " | ", list(dict.fromkeys(types))
        return "", [self.type_by_name(schema, sent=sent)]

    def type_by_name(self, schema: dict, *, sent: bool) -> str:
        kind = schema.get("type")
        if kind in SCALARS:
            return SCALARS[kind]
        if kind == "array":
            return self.array(schema, sent=sent)
        if kind == "object":
            return self.object(schema, sent=sent)
        if kind is None:
            return "unknown"
        raise ValueError(f"{self.app}: no TypeScript type is known for {schema}")

    def array(self, schema: dict, *, sent: bool) -> str:
        if "prefixItems" in schema:
            return f"[{', '.join(self.type_of(one, sent=sent) for one in schema['prefixItems'])}]"
        return f"{self.operand(schema.get('items', {}), sent=sent)}[]"

    def object(self, schema: dict, *, sent: bool) -> str:
        if schema.get("properties"):
            return f"{{ {' '.join(line for _, line in self.fields(schema, sent=sent))[:-1]} }}"
        values = list(schema.get("patternProperties", {}).values())
        if isinstance(schema.get("additionalProperties"), dict):
            values.append(schema["additionalProperties"])
        return f"Record<string, {self.type_of({'anyOf': values}, sent=sent) if values else 'unknown'}>"

    def fields(self, schema: dict, *, sent: bool) -> Iterator[tuple[str, str]]:
        """The description and the line of each field. What is sent may leave some out; an answer carries them all, but for
        the empty ones of a document kept without them (``nulls_left_out``)."""
        required = schema.get("required", [])
        for name, field in schema["properties"].items():
            key = name if IDENTIFIER.fullmatch(name) else literal(name)
            left_out = sent or (schema.get("nulls_left_out") and {"type": "null"} in field.get("anyOf", []))
            optional = "?" if left_out and name not in required else ""
            yield field.get("description", ""), f"{key}{optional}: {self.type_of(field, sent=sent)};"

    def declaration(self, component: str, *, sent: bool) -> str:
        schema, name = self.components[component], self.name(component, sent=sent)
        said = comment(schema.get("description", ""))
        if not schema.get("properties"):
            return f"{said}export type {name} = {self.type_of(schema, sent=sent)};\n"
        fields = "".join(f"{comment(text, '  ')}  {line}\n" for text, line in self.fields(schema, sent=sent))
        return f"{said}export interface {name} {{\n{fields}}}\n"

    def entry(self, operation: str) -> str:
        call = self.calls[operation]
        given = self.name(call.given, sent=True) if call.given else "Record<string, never>"
        answer = self.type_of(call.answer, sent=False)
        return f"{comment(call.said, '    ')}    '{operation}': {{ input: {given}; output: {answer} }};\n"

    def text(self) -> str:
        written = [(name, False) for name in self.answered] + [(name, True) for name in self.given - self.answered | self.split]
        types = "\n".join(self.declaration(name, sent=sent) for name, sent in sorted(written))
        entries = "".join(self.entry(name) for name in sorted(self.calls))
        return (
            f"{HEADER}import type {{}} from '@erplora/ui/sdk';\n\n{types}\n"
            f"declare module '@erplora/ui/sdk' {{\n  interface Operations {{\n{entries}  }}\n}}\n"
        )


def render(app: str, components: dict[str, dict], calls: dict[str, Call]) -> str:
    """The module of an app, from the schemas of the API and its operations by name."""
    return AppTypes(app, components, calls).text()


def is_hand_written(app: str, root: Path) -> bool:
    operation = re.compile(rf"^\s+['\"]{app}\.[\w.]+['\"]:", re.M)
    return any(operation.search(path.read_text()) for pattern in HAND_WRITTEN for path in root.glob(pattern))


def component_of(model: type[Schema]) -> str:
    return f"{schema_owner(f'{model.__module__}.{model.__qualname__}')}.{model.__name__}"


def given_by(component: str, components: dict[str, dict]) -> str | None:
    """The component an operation takes its data as; none when it admits no field."""
    schema = components[component]
    empty = schema.get("type") == "object" and not any(
        schema.get(fields) for fields in ("properties", "patternProperties", "additionalProperties")
    )
    return None if empty else component


def routed(document: dict) -> dict[str, Call]:
    """The operations with a route. One answers the same schema whatever its status (200, 201 or 202);
    what it is for is what it says of itself, without the tasks of the manual the documentation adds."""
    calls = {}
    for route in (route for methods in document["paths"].values() for route in methods.values()):
        name = route["operationId"]
        answers = [answer["content"]["application/json"]["schema"] for answer in route["responses"].values()]
        takes = route.get("parameters") or route.get("requestBody")
        given = given_by(component_of(registry[name].input), document["components"]["schemas"]) if takes else None
        calls[name] = Call({"anyOf": answers}, given, written(route.get("description", "")))
    return calls


def schema_of(model: type[Schema], mode: JsonSchemaMode, components: dict[str, dict]) -> str:
    """The component of a schema no route shows, added to the API's with those it cites. Two schemas of one name fail:
    the pages would read the fields of one on the operations of the other."""
    cited, schemas = models_json_schema([(model, mode)], schema_generator=OwnerNamedJsonSchema, ref_template=REF + "{model}")
    for name, schema in schemas["$defs"].items():
        if components.setdefault(name, schema) != schema:
            raise ValueError(f"{name} names two different schemas ({model.__module__}): give one of them another name")
    return cited[model, mode]["$ref"].removeprefix(REF)


def without_route(op: Operation, components: dict[str, dict]) -> Call:
    """An operation a page reaches by another way: a live query or the public door."""
    given = schema_of(op.input, "validation", components)
    answer = schema_of(op.output, "serialization", components)
    return Call({"$ref": REF + answer}, given_by(given, components), description_of(op))


def api_types(root: Path, *, every: bool = False) -> dict[str, str]:
    """The module of each app a page calls: of those no type is written by hand for or, with ``every``, of all."""
    from config.api import api

    document = api.get_openapi_schema(path_prefix="")
    components = dict(document["components"]["schemas"])
    calls = routed(document)
    doors = pages().values()
    for name, op in registry.items():
        if name not in calls and (on_screen(name) or entry_of(op, doors)):
            calls[name] = without_route(op, components)
    apps = sorted({name.split(".")[0] for name in calls})
    return {app: render(app, components, calls) for app in apps if every or not is_hand_written(app, root)}
