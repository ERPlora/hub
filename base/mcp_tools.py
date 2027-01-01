"""The tools of the MCP door (``base.mcp_door``), cut from the hub's own OpenAPI document (``base.api_docs``): one per
published operation, with the texts and the data its route of the API documents and nothing written apart.
"""

from collections.abc import Collection
from dataclasses import dataclass
from functools import cache

from live.meta import all_live_app_configs
from live.operations import registry
from mcp.types import Tool, ToolAnnotations

from base import api_actions, api_docs
from base.operations_told import plain_input

#: How many tools ``tools/list`` tells at once.
PAGE_SIZE = 100


@dataclass(frozen=True)
class ToolRoute:
    """The operation a tool runs, where the API serves it, and what a client is told of it."""

    operation: str
    method: str
    path: str
    tool: Tool


@cache
def tools() -> dict[str, ToolRoute]:
    """Every published operation as a tool, by the tool's name. Built once per process: the routes never change."""
    document = api_docs.public_document({config.label for config in all_live_app_configs()})
    schemas = document["components"].get("schemas", {})
    found = {}
    for path, item in document["paths"].items():
        for method, route in item.items():
            tool = _tool(method, route, schemas)
            found[tool.name] = ToolRoute(route["operationId"], method.upper(), path, tool)
    return dict(sorted(found.items()))


def page(operations: Collection[str], cursor: str | None) -> tuple[list[Tool], str | None]:
    """The tools of ``operations`` after the one ``cursor`` names, and the next page's cursor if there are more."""
    left = [
        route.tool
        for name, route in tools().items()
        if route.operation in operations and (cursor is None or name > cursor)
    ]
    listed = left[:PAGE_SIZE]
    return listed, listed[-1].name if len(left) > PAGE_SIZE else None


def _tool(method: str, route: dict, schemas: dict) -> Tool:
    operation = route["operationId"]
    action = api_actions.action_of(registry[operation])
    return Tool(
        # Not every client takes a dot in a tool's name; no operation has a hyphen, so no two names meet.
        name=operation.replace(".", "-"),
        title=route.get("summary"),
        description=route.get("description"),
        input_schema=_input_schema(route, schemas),
        annotations=ToolAnnotations(
            read_only_hint=method == "get", destructive_hint=action == api_actions.DELETE
        ),
    )


def _input_schema(route: dict, schemas: dict) -> dict:
    """What the route takes, as one object: the fields of its body, or its parameters."""
    body = route.get("requestBody")
    if body:
        taken = body["content"]["application/json"]["schema"]
        if "$ref" in taken:
            taken = schemas[taken["$ref"].removeprefix(api_docs.REF)]
    else:
        parameters = route.get("parameters", [])
        taken = {
            "type": "object",
            "properties": {parameter["name"]: parameter["schema"] for parameter in parameters},
            "required": [parameter["name"] for parameter in parameters if parameter.get("required")],
        }
    used = api_docs.schemas_used(taken, schemas)
    return _pointing_inside(plain_input({**taken, "$defs": used} if used else taken))


def _pointing_inside(schema: object) -> object:
    """``schema`` with its references to the document's schemas pointing to its own ``$defs``."""
    if isinstance(schema, list):
        return [_pointing_inside(one) for one in schema]
    if not isinstance(schema, dict):
        return schema
    return {
        key: value.replace(api_docs.REF, "#/$defs/") if key == "$ref" and isinstance(value, str) else _pointing_inside(value)
        for key, value in schema.items()
    }
