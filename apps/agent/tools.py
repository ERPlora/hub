"""The agent's tools: ``describe`` the operations of the Hub, ``read`` and ``write`` through one. They know no app: what
there is comes from the catalogue (``base.operations_told``) and what is done goes through ``apps.agent.acting``. What
cannot be done is told to the model as the result of its call and never breaks its turn."""

import json
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from live.assistant import error_content
from live.context import Scope
from live.errors import OperationError
from live.operations import registry

from apps.agent import acting, answer
from apps.agent.gateway import Call
from apps.agent.task import Task
from base.assistant import arguments
from base.operations_told import MAX_CHARS

DESCRIBE, READ, WRITE = "describe", "read", "write"
INDEX, CONTRACTS = "base.operation.index", "base.operation.describe"
#: The tool that runs an operation, by its kind.
TOOL_OF = {"query": READ, "command": WRITE}

NOT_OFFERED = error_content("not_available", "That tool was not offered in this task.")
NOT_JSON = error_content("invalid_payload", "The arguments are not a JSON object.")
NOT_NAMED = error_content("invalid_payload", "Name the operation in `operation` and give its data in `input`, a JSON object.")
NOT_LISTED = error_content("invalid_payload", "Name the app in `app` and its operations in `operations`, a list.")

_OPERATION = {"type": "string", "description": "The operation's name, app.entity.action."}
_INPUT = {"type": "object", "description": "The data the operation takes, as its contract says."}


def _tool(name: str, description: str, properties: dict, required: list[str]) -> dict:
    parameters = {"type": "object", "properties": properties, "required": required}
    return {"type": "function", "name": name, "description": description, "parameters": parameters}


_THREE = [
    _tool(
        DESCRIBE,
        "Says what there is: with nothing, the apps and their operations (`!` on the ones that write); with an app and "
        "some of its operations, what each is for and the data it takes.",
        {
            "app": {"type": "string", "description": "The app's id."},
            "operations": {"type": "array", "items": {"type": "string"}, "description": "The operations to describe."},
        },
        [],
    ),
    _tool(READ, "Reads through an operation that reads.", {"operation": _OPERATION, "input": _INPUT}, ["operation"]),
    _tool(WRITE, "Makes a change through an operation that writes.", {"operation": _OPERATION, "input": _INPUT}, ["operation", "input"]),
]


class NotDone(Exception):
    """A call that is not made: ``content``, what the model hears."""

    def __init__(self, content: str) -> None:
        super().__init__(content)
        self.content = content


@dataclass(frozen=True)
class Asked:
    """A read or a write the model asks for, its data as JSON text."""

    name: str
    arguments: str


def offered(task: Task) -> list[dict]:
    """The tools ``task`` offers, none when it may use no operation: it only answers."""
    return [] if task.operations is not None and not task.operations else list(_THREE)


def done(scope: Scope, task: Task, call: Call) -> str:
    """What ``call`` gives, as the model hears it."""
    try:
        if call.name == DESCRIBE:
            return described(scope, task, call)
        asked = asked_for(task, call)
    except NotDone as refused:
        return refused.content
    return acting.run(scope, task, asked.name, asked.arguments).content


def asked_for(task: Task, call: Call) -> Asked:
    """The operation ``call`` wants to run and its data; ``NotDone`` when it is none ``task`` offers with that tool."""
    if call.name == answer.NAME:
        raise NotDone(answer.TOO_EARLY)
    if call.name not in (READ, WRITE) or not offered(task):
        raise NotDone(NOT_OFFERED)
    sent = _object(call.arguments)
    name, data = sent.get("operation"), _read_again(sent.get("input") or {})
    if not isinstance(name, str) or not isinstance(data, dict):
        raise NotDone(NOT_NAMED)
    if task.operations is not None and name not in task.operations:
        raise NotDone(error_content("not_available", f"“{name}” is not one of the operations of this task."))
    op = registry.get(name)
    if op is None:
        return Asked(name, "{}")  # refused with its reason where it would run
    if (right := TOOL_OF[op.kind]) != call.name:
        raise NotDone(error_content("agent.wrong_tool", f"“{name}” is used with `{right}`."))
    return Asked(name, arguments.taken(op, json.dumps(data, ensure_ascii=False)))


def described(scope: Scope, task: Task, call: Call) -> str:
    """What a call to ``describe`` tells: of the operations of ``task``, as they were given to it, or of the business's."""
    sent = _object(call.arguments)
    app, names = sent.get("app") or "", sent.get("operations") or []
    if not isinstance(app, str) or not isinstance(names, list) or not all(isinstance(name, str) for name in names):
        raise NotDone(NOT_LISTED)
    if task.operations is not None:
        return json.dumps(_own(task.operations, app, names), ensure_ascii=False)
    asked = (CONTRACTS, {"app": app, "operations": names}) if app else (INDEX, {})
    try:
        return acting.call(scope, task.app, *asked, language=task.language).model_dump_json()
    except OperationError as refused:
        return error_content(refused.code, str(refused), refused.fields)


def fits(contracts: Mapping[str, dict]) -> bool:
    """Whether ``contracts`` can be told at once."""
    return len(json.dumps(dict(contracts), ensure_ascii=False)) <= MAX_CHARS


def _own(operations: Mapping[str, dict], app: str, names: list[str]) -> dict:
    ends = tuple(f".{name.removesuffix('!').strip()}" for name in names) or ("",)
    chosen = {
        name: contract
        for name, contract in operations.items()
        if (not app or name.startswith(f"{app}.")) and f".{name}".endswith(ends)
    }
    if chosen and (len(chosen) == 1 or fits(chosen)):
        return {"operations": chosen}
    return {"operations": {}, "choose_from": list(operations)}


def _object(text: str) -> dict[str, Any]:
    sent = _read_again(text)
    if not isinstance(sent, dict):
        raise NotDone(NOT_JSON)
    return sent


def _read_again(value: Any) -> Any:
    """``value``, read when it is a text that writes JSON: models now and then write an object as text."""
    if not isinstance(value, str):
        return value
    try:
        return json.loads(value)
    except ValueError:
        return value
