"""The manual of the app the model is about to use, told by itself: what the app is for and its tasks by their ids, as
its help window tells them (``base.help.get``), which reads each task whole.

What the person asks brings the one of the app that does it best, as that read already made (``opening``); a tool the
model finds or calls brings its app's with its result (``with_results``). Both stay in the conversation the browser
keeps, so a manual is told once while the model can still read it (``read_in``).
"""

import json
from collections import Counter
from collections.abc import Mapping

from django.apps import apps
from live import assistant as shared
from live.context import OperationContext
from live.errors import OperationError
from live.operations import Operation, get

from . import apps_not_on, relevance

#: The read of an app's help, whole or one task of it.
HELP = "base.help.get"
#: The key of a tool's result that holds a manual.
KEY = "app_manual"
#: The most a manual takes, in characters of its JSON. The longest of an app with help is some 2,500 (Sales, with 39
#: tasks): over this, its last tasks are left out and it says so.
MAX_CHARS = 3_000
#: The last requests of a conversation whose tools' results the model reads; erplora.com clears those of the ones before.
REQUESTS_READ = 2
#: The best tools of a turn that say which app it asks for, and how many of them have to be of it: the first one alone is
#: often of an app that only shares a word with what was said.
BEST, AGREE = 3, 2
MORE = f"It has more tasks: read them all with `{shared.tool_name(HELP)}`."


def told(ctx: OperationContext, label: str) -> dict | None:
    """The manual of app ``label`` in the person's language; none of an app without help, nor of the platform, whose
    tasks are those of every screen of the Hub."""
    if apps.get_app_config(label).kind == "platform":
        return None
    read = get(HELP)
    try:
        answer = read(ctx, read.input(app=label))
    except OperationError:
        return None
    tasks = {flow.id: flow.title for flow in answer.flows}
    manual = {"app": label, "name": answer.name, "purpose": answer.purpose, "tasks": tasks}
    while len(written(manual)) > MAX_CHARS and tasks:
        tasks.popitem()
        manual["more"] = MORE
    return manual


def written(content: dict) -> str:
    return json.dumps(content, ensure_ascii=False)


def read_in(messages: list[dict]) -> set[str]:
    """The apps whose manual the model reads in ``messages``."""
    said = [at for at, message in enumerate(messages) if message.get("role") == "user"]
    start = said[-REQUESTS_READ] if len(said) >= REQUESTS_READ else 0
    results = (_result(message) or {} for message in messages[start:] if message.get("role") == "tool")
    return {manual["app"] for result in results if isinstance(manual := result.get(KEY), dict) and "app" in manual}


def _result(message: dict) -> dict | None:
    """What a tool gave in ``message``, when it is a JSON object."""
    try:
        result = json.loads(message.get("content") or "")
    except (TypeError, ValueError):
        return None
    return result if isinstance(result, dict) else None


def asked_for(tools: Mapping[str, Operation], offered: list[Operation], said: str, language: str) -> str | None:
    """The app the person asks for with ``said``: the one of most of the best tools ``offered``. When its name is a
    longer one than they said and has the whole name of another app of theirs, that one: «una reserva» is of Reservas,
    not of Reservas online. None while the best tools are of an app each."""
    asides = {*relevance.ALWAYS, relevance.FIND_TOOLS}
    best = Counter([op.app_label for op in offered if op.name not in asides][:BEST]).most_common(1)
    if not best or best[0][1] < AGREE:
        return None
    label, words = best[0][0], shared.stems(said)
    name = apps_not_on.names(label, language)
    if name <= words:
        return label
    others = sorted({op.app_label for op in tools.values()})
    return next((other for other in others if apps_not_on.names(other, language) <= name & words), label)


def opening(ctx: OperationContext, messages: list[dict], label: str | None) -> list[dict]:
    """The messages that tell the manual of app ``label``, the one the person has just asked for (``asked_for``): the
    model's call of its help and the answer. None when the conversation goes on from a tool's result or when the model
    already reads it."""
    if not messages or messages[-1].get("role") != "user":
        return []
    manual = told(ctx, label) if label and label not in read_in(messages) else None
    if manual is None:
        return []
    # A provider refuses two calls of a conversation with the same id.
    call_id = f"manual_{len(messages)}"
    function = {"name": shared.tool_name(HELP), "arguments": json.dumps({"app": label})}
    return [
        {"role": "assistant", "content": "", "tool_calls": [{"id": call_id, "type": "function", "function": function}]},
        {"role": "tool", "tool_call_id": call_id, "content": written({KEY: manual})},
    ]


def with_results(
    ctx: OperationContext, tools: Mapping[str, Operation], messages: list[dict], results: list[dict], calls: dict[str, str]
) -> list[dict]:
    """``results``, what the calls of a round gave (``calls``: each one's tool by its id), each with the manual of the
    app of its tool, or of the best tool a search found, unless the model already reads it. A result that is no JSON
    object goes as it is."""
    read = read_in(messages)
    told_with = []
    for message in results:
        result = _result(message)
        label = _app_of(calls.get(message["tool_call_id"], ""), result, tools) if result is not None else None
        manual = told(ctx, label) if label and label not in read else None
        if manual is not None:
            read.add(label)
            message = {**message, "content": written({**result, KEY: manual})}
        told_with.append(message)
    return told_with


def _app_of(name: str, result: dict, tools: Mapping[str, Operation]) -> str | None:
    """The app of the tool ``name`` or, for the search of the rest, of the first one it found."""
    if name == shared.tool_name(relevance.FIND_TOOLS):
        name = next((found["name"] for found in result.get("tools", ())), "")
    op = shared.operation_of(name, tools)
    return op.app_label if op is not None else None


def with_read(offered: list[Operation], tools: Mapping[str, Operation], messages: list[dict]) -> list[Operation]:
    """``offered`` with the read of one task (``HELP``) at hand while the model reads a manual in ``messages``."""
    if HELP not in tools or not read_in(messages):
        return offered
    return relevance.before_search(offered, tools[HELP])
