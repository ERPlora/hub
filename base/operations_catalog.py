"""The catalogue of the Hub's operations, as JSON files: what each one is for, the data it takes and what it answers.

``manage.py collect_operations`` writes it when the image is built. ``index.json`` lists every app's operations by
entity, short enough to read first; ``<app>.json`` holds the whole contract of each. The contracts come from the
operations' own declarations: their schemas, their docstrings and the routes of the API; the tasks each one takes part
in, from the WORKBOOKs (``base.workbook_tasks``). What an operation says to the assistant (``ai=``) is not read.
"""

import json
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

from django.core.serializers.json import DjangoJSONEncoder
from django.utils.translation import override
from live.operations import Operation, registry
from pydantic.errors import PydanticUserError

from base.operation_description import description_of
from base.workbook_tasks import tasks_of

INDEX = "index.json"


class OperationsCatalogError(Exception):
    """An operation whose contract cannot be written as JSON."""


@dataclass(frozen=True)
class Collected:
    operations: int
    apps: int
    with_route: int
    total_bytes: int
    largest_file: str
    largest_bytes: int


def write_catalog(directory: Path) -> Collected:
    """Write the catalogue into ``directory``, nothing at all if an operation cannot be described."""
    catalog = build_catalog()
    files = {name: _encoded(document) for name, document in catalog.items()}
    directory.mkdir(parents=True, exist_ok=True)
    for name, content in files.items():
        (directory / name).write_bytes(content)
    entries = [entry for name, document in catalog.items() if name != INDEX for entry in document.values()]
    largest = max(files, key=lambda name: len(files[name]))
    return Collected(
        operations=len(entries),
        apps=len(files) - 1,
        with_route=sum(entry["route"] is not None for entry in entries),
        total_bytes=sum(map(len, files.values())),
        largest_file=largest,
        largest_bytes=len(files[largest]),
    )


def build_catalog() -> dict[str, dict]:
    """The document of each file of the catalogue, by the file's name; its texts in English."""
    with override("en"):
        contracts = {name: _contract(op) for name, op in sorted(registry.items())}
        routes = _routes()
    apps: dict[str, dict] = defaultdict(dict)
    for name, contract in contracts.items():
        apps[registry[name].app_label][name] = contract | {"route": routes.get(name), "tasks": tasks_of(name)}
    return {INDEX: {app: _by_entity(entries) for app, entries in apps.items()}} | {
        f"{app}.json": entries for app, entries in apps.items()
    }


def _contract(op: Operation) -> dict:
    try:
        contract = {
            "name": op.name,
            "kind": op.kind,
            "permission": op.permission,
            "description": description_of(op),
            "input": op.input.model_json_schema(mode="validation"),
            "output": op.output.model_json_schema(mode="serialization"),
        }
        # Lazy translations become text here, while English is the active language.
        return json.loads(json.dumps(contract, cls=DjangoJSONEncoder))
    except (PydanticUserError, TypeError, ValueError) as error:
        raise OperationsCatalogError(f"{op.name} cannot be written as JSON: {error}") from error


def _routes() -> dict[str, dict[str, str]]:
    """The method and path that serve each operation: every route's ``operationId`` is its operation's name."""
    # The API imports every app's routes, and those import base.
    from config.api import api

    return route_map(api.get_openapi_schema())


def _by_entity(entries: dict[str, dict]) -> dict[str, dict[str, list[str]]]:
    entities: dict[str, dict[str, list[str]]] = {}
    for name, entry in entries.items():
        _, entity, action = name.split(".")
        actions = entities.setdefault(entity, {"reads": [], "writes": [], "without_route": []})
        actions["writes" if entry["kind"] == "command" else "reads"].append(action)
        if entry["route"] is None:
            actions["without_route"].append(action)
    return entities


def _encoded(document: dict) -> bytes:
    return json.dumps(document, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()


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
