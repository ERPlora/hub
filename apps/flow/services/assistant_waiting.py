"""The notice to wait of an «Ask me first» step (``waiting``, FLOW-F38): the assistant writes it beside the change it
asks for, in one more datum of its tool, and it is sent as soon as the change waits for a person's yes. When no yes
comes, whoever was told is not forgotten: the step's ``unanswered`` action is done."""

import datetime as dt
import json

from live.context import OperationContext
from live.errors import OperationError
from live.operations import Operation

from apps.flow.models import FlowRun
from apps.flow.queries.reads import TURN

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
    was sent or not (it failed, or its action answers that it sent nothing): the history says which."""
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
        left, _outcome, _extras = _operation_step(ctx, run, run.flow, notice, data)
        sent = left.get("sent") is not False
    except (StepFailed, OperationError):
        sent = False
    run.outputs = {**run.outputs, TURN: {**(run.outputs.get(TURN) or {}), "told": sent}}
    _log(run, step, "assistant_used", now, operation=waiting["operation"], ok=sent)


def left_unanswered(ctx: OperationContext, run: FlowRun, step: dict, now: dt.datetime) -> None:
    """No yes came to the change ``run`` waits on: does the step's ``unanswered`` action, only for whoever was told to
    wait. The run ends all the same when it fails, and the history says why."""
    action = (step.get("waiting") or {}).get("unanswered")
    if not action or not (run.outputs.get(TURN) or {}).get("told"):
        return
    done = {"id": step["id"], "kind": "command", "operation": action["operation"], "params": action.get("params") or {}}
    try:
        _operation_step(ctx, run, run.flow, done, _data(run))
    except (StepFailed, OperationError) as refused:
        failure = refused if isinstance(refused, StepFailed) else StepFailed(refused.code, refused.message)
        _log(run, done, "failed", now, error=failure.entry())
        return
    _log(run, done, "done", now)
