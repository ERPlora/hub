"""The task an «Ask the assistant» step gives the agent (``apps.agent.turn``; FLOW-F38): what it may use and what it is
told. The agent works on it for Automations, in the chain of the run that asks it."""

from live.context import OperationContext
from live.operations import Operation

from apps.agent import acting
from apps.agent.task import Task
from apps.flow.apps import RUN_ACTOR
from apps.flow.models import Flow, FlowRun
from apps.flow.queries.catalog import ask_first_catalog, catalog_operations
from apps.flow.queries.earlier_proposals import told as earlier_told
from base import operations_told

from . import assistant_waiting

#: Nobody is in front of the step.
UNATTENDED = (
    "This is a step of the automation «%(name)s» and nobody is watching: never ask whoever runs it a question, decide "
    "with your tools and answer with what you found or did, in a few words."
)
CHANGES = {
    "ask": "A change you ask for waits for a person's yes before it is made. When its call comes back with its result, "
    "that yes was given and it is done: say it as done, never as pending nor as a mistake of yours, and do not ask for "
    "it again. When it comes back with an error, nothing changed.",
    "auto": "A change you ask for is made at once, for real.",
}


def offered(ctx: OperationContext, flow: Flow, step: dict) -> dict[str, Operation]:
    """What the step may use: what it names AND the automation was granted, of the active apps, that the agent may run
    (``acting.can``). Cancelling a booking (``ASK_FIRST``) only when it asks first."""
    catalog = ask_first_catalog(ctx.scope) if step.get("mode", "ask") == "ask" else catalog_operations(ctx.scope)
    return {
        name: catalog[name]
        for name in step.get("tools") or []
        if name in flow.grants and name in catalog and acting.can(name)
    }


def of(ctx: OperationContext, run: FlowRun, step: dict) -> Task:
    """The task of ``step`` in ``run``. The data the step fixes are not told: they go in over whatever the agent sends."""
    flow = run.flow
    operations = offered(ctx, flow, step)
    contracts = operations_told.current().contracts(operations)
    mode = CHANGES.get(step.get("mode", "ask"), CHANGES["ask"])
    parts = [f"{UNATTENDED % {'name': flow.name}} {mode}" if operations else UNATTENDED % {"name": flow.name}, earlier_told(run)]
    return Task(
        app="flow",
        language=flow.language,
        instructions="\n\n".join(part for part in parts if part),
        operations={name: _shown(step, operations[name], contract) for name, contract in contracts.items()},
        also=step.get("also") or {},
        cause=f"{RUN_ACTOR}{run.id}",
    )


def _shown(step: dict, op: Operation, contract: dict) -> dict:
    """``contract`` as the step tells it: what it is for and its data, without those the step fixes and with the notice
    to wait written beside a change (``assistant_waiting``)."""
    fixed = (step.get("pinned") or {}).get(op.name) or {}
    data = dict(contract["input"])
    data["properties"] = {name: said for name, said in data.get("properties", {}).items() if name not in fixed}
    if "required" in data:
        data["required"] = [name for name in data["required"] if name not in fixed]
    return {
        "kind": contract["kind"],
        "description": contract["description"],
        "input": assistant_waiting.offered(step, op, data),
    }
