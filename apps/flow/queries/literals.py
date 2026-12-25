"""What a step writes itself for the datum of an action or a read that this could never take («15/01/2027» for a day):
said when the automation is saved, beside the field, instead of stopping every run (FLOW-F11, FLOW-F37)."""

import datetime as dt
from collections.abc import Iterator
from typing import Any

import pydantic
from django.utils.translation import gettext_lazy as _
from live.context import Scope
from live.operations import Operation

from apps.flow import document, phrasing
from base.validation_messages import refused_fields

from .catalog import action_fields, grantable_operations

NOT_A_LIST = _("Add its values one by one.")
ONLY_DATA = _("Only a piece of data of the automation fits here.")
PINNED_REFUSED = _("“%(field)s” of “%(name)s”: %(reason)s")

#: What a datum of each type has to be to be taken, whatever else its action asks of it.
SHAPES = {
    kind: pydantic.create_model(f"{shape.__name__}Datum", value=(shape, ...))
    for kind, shape in (("date", dt.date), ("time", dt.time), ("date-time", dt.datetime), ("array", list), ("object", dict))
}


def _only_data(field: dict) -> bool:
    """Whether ``field`` takes rows, or several data together, which nobody can type."""
    item = field["item"]
    return field["type"] == "object" or bool(item and item["type"] == "object" and not item["words"])


def _shape_problem(kind: str, value: Any) -> str | None:
    """Why ``value`` is no datum of type ``kind``; ``None`` for one still empty or only known when it runs."""
    shape = SHAPES.get(kind)
    if shape is None or document.blank(value) or (isinstance(value, str) and document.references(value)):
        return None
    try:
        shape.model_validate({"value": value})
    except pydantic.ValidationError as invalid:
        return next(iter(refused_fields(invalid).values()))
    return None


def literal_problem(field: dict, value: Any) -> str | None:
    """Why the datum ``field`` of an action (``action_fields``) can never take ``value``, or ``None``: nothing is said of
    one still empty nor of what is only known when it runs."""
    if document.blank(value) or document.is_path(value):
        return None
    if isinstance(value, str) and field["type"] in ("array", "object"):
        return str(ONLY_DATA if _only_data(field) else NOT_A_LIST)
    if isinstance(value, list) and field["item"]:
        return next((problem for one in value if (problem := _shape_problem(field["item"]["type"], one))), None)
    return _shape_problem(field["type"], value)


def _takes(op: Operation, name: str, value: Any) -> bool:
    """Whether the datum ``name`` of ``op`` takes ``value`` as it is, though it is not of the type the catalog gives it:
    a birthday without its year (``--05-12``) is no date, and its action takes it."""
    declared = op.input.model_fields[name]
    try:
        pydantic.create_model("Datum", value=(declared.annotation, declared)).model_validate({"value": value})
    except pydantic.ValidationError:
        return False
    return True


def _refused(scope: Scope, name: str, values: dict[str, Any]) -> Iterator[tuple[str, str]]:
    """Each datum of ``values`` the operation ``name`` can never take, with why; none of one not available here."""
    op = grantable_operations(scope).get(name)
    for field in action_fields(op) if op else ():
        value = values.get(field["name"])
        problem = literal_problem(field, value)
        if problem is not None and not _takes(op, field["name"], value):
            yield field["name"], problem


def _pinned_refused(scope: Scope, pinned: dict[str, dict[str, Any]]) -> str | None:
    """The first datum an «Ask the assistant» step fixes that its tool can never take, named, with why."""
    said = phrasing.current()
    for name, fixed in pinned.items():
        for field, reason in _refused(scope, name, fixed):
            named = {"field": phrasing.field_label(field, said), "name": phrasing.action_words(name, said)}
            return str(PINNED_REFUSED) % (named | {"reason": reason})
    return None


def literal_problems(scope: Scope, steps: list[Any]) -> dict[str, str]:
    """What the steps of a document write that the action can never take, by field (``steps.<n>.params.<datum>``,
    ``steps.<n>.pinned``)."""
    problems: dict[str, str] = {}
    for index, step in enumerate(steps):
        if step.kind in ("command", "query"):
            for field, reason in _refused(scope, step.operation, step.params):
                problems[f"steps.{index}.params.{field}"] = reason
        elif step.kind == "assistant" and (reason := _pinned_refused(scope, step.pinned or {})):
            problems[f"steps.{index}.pinned"] = reason
    return problems
