"""What a change the assistant asks for does, to tell two that do the same (FLOW-F38): the model never writes the same
one twice alike, so what it only writes beside it does not count."""

import datetime as dt
import json
from typing import Any

import pydantic
from django.utils import timezone
from live.context import OperationContext
from live.operations import Operation, registry
from pydantic.fields import FieldInfo

from base.assistant import card_reads
from base.business import business_zone

#: The data that say something beside a change and not what it does. One that a write leaves as it is until told
#: otherwise (``None`` by default: the new notes of a booking) is what that write changes, and counts.
BESIDE = frozenset({"guest_name", "internal_notes", "notes", "reason", "source"})


def decides(ctx: OperationContext, op: Operation, arguments: str) -> object:
    """What ``op`` would do with ``arguments``, equal for two that do the same: without what is only said beside it, each
    moment as one instant and each record by its id, also when its name was said. ``arguments`` as they came when ``op``
    refuses them."""
    try:
        return _of(ctx, op, op.input.model_validate(json.loads(arguments or "{}")))
    except (ValueError, pydantic.ValidationError):
        return arguments


def _of(ctx: OperationContext, op: Operation, value: Any) -> Any:
    if isinstance(value, pydantic.BaseModel):
        return _data(ctx, op, value)
    if isinstance(value, list):
        return [_of(ctx, op, item) for item in value]
    if isinstance(value, dt.datetime):
        return value if timezone.is_aware(value) else value.replace(tzinfo=business_zone())
    return value


def _counts(name: str, field: FieldInfo) -> bool:
    return name != "attempt_key" and (name not in BESIDE or field.default is None)


def _data(ctx: OperationContext, op: Operation, said: pydantic.BaseModel) -> dict:
    fields = type(said).model_fields
    data = {name: _of(ctx, op, getattr(said, name)) for name, field in fields.items() if _counts(name, field)}
    for name, field in fields.items():
        mark = field.json_schema_extra
        refers = mark.get("refers") if isinstance(mark, dict) else None
        if refers and refers.get("as_said") and refers.get("unless"):
            _by_its_id(ctx, op, data, name, refers)
    return data


def _by_its_id(ctx: OperationContext, op: Operation, data: dict, name: str, refers: dict) -> None:
    """Puts in ``data`` the id of the record ``name`` says in words, found as the write will find it, and takes out the
    words and what only helps to find it; words that name none, or several, stay as said."""
    [known, *_] = refers["unless"]
    within = refers.get("within", ())
    beside = {other: data[other] for other in within if data.get(other) not in (None, "")}
    if data.get(known) is None and data.get(name):
        failure, found = card_reads.run(ctx, op, registry[refers["read"]], {**beside, refers["by"]: data[name]})
        if failure is None:
            data[known] = found.id
        else:
            data[name] = data[name].casefold()
    if data.get(known) is not None:
        for spare in (name, *within):
            data.pop(spare, None)
