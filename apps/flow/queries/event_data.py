"""What an event brought the last time it happened in this business: its row of the outbox, and the names of its data."""

from collections.abc import Iterator
from typing import Any

from live.context import OperationContext
from live.models import OutboxEvent

from apps.flow import document, phrasing


def last_event(ctx: OperationContext, name: str) -> OutboxEvent | None:
    return (
        OutboxEvent.objects.filter(scope_kind=ctx.scope.kind, name=name)
        .order_by("-created_at", "-id")
        .first()
    )


def _paths(value: dict[str, Any], prefix: str) -> Iterator[str]:
    """The path of each datum of ``value``, as «Which data?» offers them (``flatten`` of ``frontend/lib/document.ts``):
    what an object holds instead of the object, and nothing of a list, which no path reads."""
    for key, inner in value.items():
        path = f"{prefix}.{key}"
        if not document.is_path(path) or isinstance(inner, list):
            continue
        if isinstance(inner, dict):
            yield from _paths(inner, path)
        else:
            yield path


def brought(ctx: OperationContext, name: str) -> dict[str, str]:
    """The data the last event ``name`` brought, by path, each by its name on the screens in the active language; none
    when it has not happened here. Never their values, which only ``flow.event.sample`` gives, to who manages."""
    event = last_event(ctx, name)
    said = phrasing.current()
    return {path: phrasing.path_label(path, said) for path in _paths(event.payload, "input")} if event else {}
