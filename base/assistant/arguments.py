"""The arguments of a tool call as its tool takes them. Models now and then write a list or an object as JSON text
(``"names": "[\\"task.task.create\\"]"``), most of all where the datum may also be nothing, and repeat it however often
they hear that the tool refuses it. Such a text is taken as the list or object it writes, as the MCP SDK takes a tool's
arguments; a datum its tool takes as text keeps its text."""

import json
from typing import Any

import pydantic
from live.operations import Operation

#: How many times a text is read again: a list written as text, and that text written as text once more.
LAYERS = 2


def taken(op: Operation, arguments: str) -> str:
    """``arguments`` (JSON text), with each datum ``op``'s input refuses that is a text writing a list or an object
    taken as that list or object; as they came when there is none."""
    try:
        data = json.loads(arguments or "{}")
    except ValueError:
        return arguments
    if not isinstance(data, dict):
        return arguments
    unwrapped = {name: _unwrapped(data[name]) for name in _refused_texts(op, data)}
    written = {name: value for name, value in unwrapped.items() if isinstance(value, list | dict)}
    return json.dumps({**data, **written}, ensure_ascii=False) if written else arguments


def _refused_texts(op: Operation, data: dict) -> set[str]:
    """The data of ``data`` that ``op``'s input refuses and that came as text."""
    try:
        op.input.model_validate(data)
    except pydantic.ValidationError as exc:
        refused = {error["loc"][0] for error in exc.errors() if error["loc"]}
        return {name for name in refused if isinstance(data.get(name), str)}
    return set()


def _unwrapped(value: Any) -> Any:
    for _ in range(LAYERS):
        if not isinstance(value, str):
            break
        try:
            value = json.loads(value)
        except ValueError:
            break
    return value
