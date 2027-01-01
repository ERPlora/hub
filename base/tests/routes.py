"""What an API test compares: the routes a router binds to its operations, the ones the OpenAPI publishes and the ones
the SPA's op → route map (``frontend/generated/operations.json``, which ``manage.py export_operation_routes`` writes from
the OpenAPI) gives them. Paths are as the router binds them, without the ``/api`` it is mounted under, unless a name
says otherwise."""

import json

from django.conf import settings
from django.urls import resolve


def bound_routes(router) -> set[tuple[str, str, str]]:
    """``(METHOD, path, operation)`` of every route ``router`` binds."""
    return {
        (method, path, route.operation_id)
        for path, view in router.path_operations.items()
        for route in view.operations
        for method in route.methods
    }


def published_routes(client, prefix: str, host: str) -> set[tuple[str, str, str]]:
    """``(METHOD, path, operation)`` of each operation named ``<prefix>…`` that ``/api/openapi.json`` publishes on
    ``host`` (the host gate reads the business's row: the test needs the database)."""
    paths = client.get("/api/openapi.json", HTTP_HOST=host).json()["paths"]
    return {
        (method.upper(), path.removeprefix("/api"), operation["operationId"])
        for path, methods in paths.items()
        for method, operation in methods.items()
        if operation["operationId"].startswith(prefix)
    }


def assert_bound(method: str, path: str, operation: str) -> None:
    """One of the routers of ``base/api/`` binds ``path`` to ``operation`` alone and by ``method`` alone, and it
    resolves under ``/api``."""
    from base.api import ROUTERS

    [view] = [router.path_operations[path] for router in ROUTERS if path in router.path_operations]
    [route] = view.operations
    assert (route.methods, route.operation_id) == ([method], operation)
    assert resolve(f"/api{path}").url_name


def spa_route_map(prefix: str) -> set[tuple[str, str, str]]:
    """``(METHOD, path, operation)`` of each operation named ``<prefix>…`` in the map, the path as the map writes it."""
    spa = json.loads((settings.BASE_DIR / "frontend" / "generated" / "operations.json").read_text())
    return {(route["method"].upper(), route["path"], op) for op, route in spa.items() if op.startswith(prefix)}


def spa_routes(prefix: str) -> set[tuple[str, str, str]]:
    """``spa_route_map`` with each path as the router binds it."""
    return {(method, path.removeprefix("/api"), op) for method, path, op in spa_route_map(prefix)}
