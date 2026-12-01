"""The arguments of a tool call as its tool takes them. Models now and then write a list or an object as JSON text
(``"names": "[\\"task.task.create\\"]"``), most of all where the datum may also be nothing, and repeat it however often
they hear that the tool refuses it. Such a text is taken as the list or object it writes, as the MCP SDK takes a tool's
arguments; a datum its tool takes as text keeps its text, and so does one its tool refuses for what it says (a country it
does not know, a date it cannot read): the tool refuses it as before, with its own reason."""

import json
from typing import Any

import pydantic
from live.operations import Operation

#: How many times a text is read again: a list written as text, and that text written as text once more.
LAYERS = 2

#: Pydantic's reasons for refusing a datum that had to be a list or an object and came as something else.
NO_LIST_NOR_OBJECT = frozenset(
    {"list_type", "tuple_type", "set_type", "frozen_set_type", "dict_type", "model_type", "model_attributes_type", "dataclass_type"}
)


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
    """The data of ``data`` that came as text and that ``op``'s input refuses for not being a list or an object."""
    try:
        op.input.model_validate(data)
    except pydantic.ValidationError as exc:
        refused = {error["loc"][0] for error in exc.errors() if error["loc"] and _wants_list_or_object(error)}
        return {name for name in refused if isinstance(data.get(name), str)}
    return set()


def _wants_list_or_object(error: Any) -> bool:
    """Whether ``error`` refuses a text for not being a list or an object. A nested schema reads a text as an object
    with none of its data, so its refusal is a datum missing inside the text."""
    return error["type"] in NO_LIST_NOR_OBJECT or (error["type"] == "missing" and len(error["loc"]) > 1)


def _unwrapped(value: Any) -> Any:
    for _ in range(LAYERS):
        if not isinstance(value, str):
            break
        try:
            value = json.loads(value)
        except ValueError:
            break
    return value
