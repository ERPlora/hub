"""The documentation of the business's API, without the ORM.

:func:`public_document` cuts the hub's own OpenAPI document (django-ninja's, of every route) down to what the apps a
business has publish (``expose_api``): their routes, the bearer key that opens them (``erpk_live_…``, ``base.api_keys``)
and only the schemas those routes use. The platform's own routes (keys, approvals, people…) are never in it. The whole
document is built once per process: the routes are fixed from start-up. :func:`routes` reads the same one for the
catalogue of operations (``base.operations_catalog``).
"""

import copy
import json
from functools import cache
from pathlib import Path

from live.assistant import description
from live.operations import registry as operation_registry

from base import operation_call

SECURITY_SCHEME = "ApiKey"
_REF = "#/components/schemas/"


@cache
def _whole() -> str:
    from config.api import api

    return json.dumps(api.get_openapi_schema())


def routes() -> dict[str, dict[str, str]]:
    """The method and path of every route, by the name of the operation it serves (its ``operationId``)."""
    return route_map(json.loads(_whole()))


#: The SPA's op → route map, from the Hub's root: the SDK's API client reads it (frontend/generated/operation-routes.ts).
#: ``manage.py export_operation_routes`` writes it with ``route_map_text``; nobody edits it by hand.
ROUTE_MAP = Path("frontend", "generated", "operations.json")


def route_map(schema: dict) -> dict[str, dict[str, str]]:
    """The method and path of every route of ``schema``, the API's OpenAPI, by its ``operationId``: its operation's
    name."""
    return {
        route["operationId"]: {"method": method, "path": path}
        for path, methods in schema["paths"].items()
        for method, route in methods.items()
    }


def route_map_text(schema: dict) -> str:
    """The text of ``ROUTE_MAP``: ``route_map`` sorted by name, with two spaces of indent and a newline at the end."""
    return json.dumps(dict(sorted(route_map(schema).items())), ensure_ascii=False, indent=2) + "\n"


def _refs(node: object) -> set[str]:
    text = json.dumps(node)
    found, start = set(), 0
    while (at := text.find(_REF, start)) != -1:
        end = text.index('"', at)
        found.add(text[at + len(_REF) : end])
        start = end
    return found


def public_document(apps: set[str]) -> dict:
    """The OpenAPI document of what ``apps`` publish: their published routes only, opened with a bearer key."""
    whole = json.loads(_whole())
    paths: dict[str, dict] = {}
    for path, item in whole.get("paths", {}).items():
        kept = {}
        for method, route in item.items():
            op = operation_registry.get(route.get("operationId", "")) if isinstance(route, dict) else None
            if op is None or not op.expose_api or op.app_label not in apps:
                continue
            route = copy.deepcopy(route)
            route.pop("security", None)
            # What the hub's document adds after what the route says is left out: the page shows this on one line.
            # The assistant's text only stands in for a route that brings none of its own.
            said = operation_call.written(route.pop("description", "")) or description(op)
            if said:
                route["description"] = said
            kept[method] = route
        if kept:
            paths[path] = kept
    schemas = whole.get("components", {}).get("schemas", {})
    needed, pending = set(), _refs(paths)
    while pending:
        name = pending.pop()
        if name in needed or name not in schemas:
            continue
        needed.add(name)
        pending |= _refs(schemas[name])
    components: dict = {"securitySchemes": {SECURITY_SCHEME: {"type": "http", "scheme": "bearer"}}}
    if needed:
        components["schemas"] = {name: schemas[name] for name in sorted(needed)}
    return {
        "openapi": whole.get("openapi", "3.1.0"),
        "info": whole.get("info", {}),
        "paths": paths,
        "components": components,
        "security": [{SECURITY_SCHEME: []}],
    }
