"""The notice to wait of an «Ask me first» step (``waiting``, FLOW-F38): the assistant writes it beside the change it
asks for, in one more datum of its tool, and it is sent as soon as the change waits for a person's yes."""

import datetime as dt
import json

from live.context import OperationContext
from live.errors import OperationError
from live.operations import Operation

from apps.flow.models import FlowRun

from .engine import StepFailed, _data, _log, _operation_step

#: The datum added to each change's tool.
MEANWHILE = "meanwhile"
_SPEC = {
    "type": "string",
    "description": "What to tell whoever asked for this, now, while a person of the business decides on it: one short, "
    "friendly sentence in the language they wrote in, that you are checking it and will confirm shortly. Never that it "
    "is done.",
}
#: The longest notice sent.
_LONGEST = 500


def _tells(step: dict, op: Operation) -> bool:
    return bool(step.get("waiting")) and op.kind == "command" and step.get("mode", "ask") == "ask"


def offered(step: dict, op: Operation, parameters: dict) -> dict:
    """``op``'s ``parameters`` as the assistant sees them, with the notice it writes when ``step`` sends one."""
    if not _tells(step, op):
        return parameters
    properties = {**parameters.get("properties", {}), MEANWHILE: _SPEC}
    return {**parameters, "properties": properties, "required": [*parameters.get("required", []), MEANWHILE]}


def taken(step: dict, op: Operation, arguments: str) -> tuple[str, str]:
    """``(the change's own arguments, the notice written beside them)``; ``""`` when it wrote none."""
    if not _tells(step, op):
        return arguments, ""
    try:
        sent = json.loads(arguments or "{}")
    except ValueError:
        return arguments, ""
    if not isinstance(sent, dict):
        return arguments, ""
    written = sent.pop(MEANWHILE, "")
    return json.dumps(sent, ensure_ascii=False), written.strip()[:_LONGEST] if isinstance(written, str) else ""


def tell(ctx: OperationContext, run: FlowRun, step: dict, written: str, now: dt.datetime) -> None:
    """Sends the notice of ``step``, in the words ``written`` or, without them, in its own. The change waits whether it
    could be sent or not: the history says which."""
    waiting = step.get("waiting")
    if not waiting:
        return
    data = _data(run)
    params = dict(waiting.get("params") or {})
    if written:
        # Read as a datum, so nothing it writes is filled in as a text of the automation.
        params[waiting["said"]] = f"steps.{step['id']}.{MEANWHILE}"
        data = {**data, "steps": {**data["steps"], step["id"]: {MEANWHILE: written}}}
    notice = {"id": step["id"], "kind": "command", "operation": waiting["operation"], "params": params}
    try:
        _operation_step(ctx, run, run.flow, notice, data)
        sent = True
    except (StepFailed, OperationError):
        sent = False
    _log(run, step, "assistant_used", now, operation=waiting["operation"], ok=sent)
