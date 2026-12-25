"""The data an earlier step leaves that only take the values of a list (a task's priority), with their words: what a
condition on them is chosen from and how the assistant's card says it (FLOW-F10, FLOW-F25), as ``event_choices`` does
for what an event brings."""

from collections.abc import Iterable
from typing import Any

from django.utils import translation
from live.operations import registry

from apps.flow import phrasing

from .catalog import output_lists


def step_lists(steps: Iterable[dict], language: str | None = None) -> dict[str, list[dict[str, Any]]]:
    """``output_lists`` of every action and read of ``steps``, by path (``steps.s1.priority``), in ``language`` or the
    active one. A read that only counts leaves none."""
    said = phrasing.Phrasing(language or (translation.get_language() or "en").split("-")[0])
    found = {}
    for step in steps:
        op = registry.get(str(step.get("operation") or ""))
        if op is not None and step.get("result") != "count":
            found |= {f"steps.{step.get('id')}.{datum}": values for datum, values in output_lists(op, said).items()}
    return found
