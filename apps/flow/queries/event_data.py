"""What an automation reads of the event that starts it and that event does not bring, said beside where it is read when
the automation is saved (FLOW-F10, FLOW-F11). What an event brings is known from the last time it really happened in
the business; while it has not happened there, nothing is said."""

from collections.abc import Iterator
from typing import Any

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext

from apps.flow import document, phrasing

from .dry_run import last_event

NOT_BROUGHT = _("“%(datum)s” does not come with “%(event)s”: choose another datum or take it out.")

#: The texts of each kind of step that insert data, by the field a refusal names.
TEXTS = {"ask": ("title", "details"), "http": ("url", "headers", "body"), "assistant": ("prompt", "pinned")}


def _condition_reads(condition: dict[str, Any]) -> list[str]:
    """The data a condition looks at and the data it compares them with."""
    return [*condition, *document.references(list(condition.values()))]


def _reads(index: int, step: dict[str, Any]) -> Iterator[tuple[str, list[str]]]:
    """Each field of the step at ``index`` that may read data, by the key a refusal names, with the data it reads."""
    prefix = f"steps.{index}"
    if step.get("run_if"):
        yield f"{prefix}.run_if", _condition_reads(step["run_if"])
    kind = step.get("kind")
    if kind in ("command", "query"):
        for field, value in (step.get("params") or {}).items():
            yield f"{prefix}.params.{field}", document.references(value)
    elif kind == "condition":
        yield f"{prefix}.when", _condition_reads(step.get("when") or {})
    for field in TEXTS.get(kind, ()):
        yield f"{prefix}.{field}", document.references(step.get(field))


def brings(payload: Any, path: str) -> bool:
    """Whether an event that brought ``payload`` brings the datum ``path`` (``input.…``). Only a name missing where the
    event brought its data is known not to come: what goes inside a datum that came empty may come another time."""
    current = payload
    for part in path.split(".")[1:]:
        if not isinstance(current, dict):
            return True
        if part not in current:
            return False
        current = current[part]
    return True


def event_data_problems(ctx: OperationContext, event: str, conditions: dict, steps: list[dict]) -> dict[str, str]:
    """The fields of an automation started by ``event`` (its «Only when…» ``conditions`` and its ``steps``) that read a
    datum that event does not bring, each with why; nothing while ``event`` has not happened in the business."""
    last = last_event(ctx, event) if event else None
    if last is None:
        return {}
    said = phrasing.current()
    problems: dict[str, str] = {}
    fields = [("trigger.filter", _condition_reads(conditions)), *(read for i, step in enumerate(steps) for read in _reads(i, step))]
    for key, paths in fields:
        missing = next(
            (path for path in paths if path.startswith("input.") and document.is_path(path) and not brings(last.payload, path)),
            None,
        )
        if missing is not None:
            problems[key] = str(NOT_BROUGHT) % {
                "datum": phrasing.path_label(missing, said),
                "event": phrasing.event_label(event, said),
            }
    return problems
