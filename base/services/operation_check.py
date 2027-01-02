"""What a write would refuse and what its card says in its app's words, asked before the assistant of the browser shows
its card (``base.operation.check``).

A command only because the data of a write travel in the body of a POST, never in an address: it writes nothing."""

import json

from live import assistant as shared
from live.context import OperationContext
from live.errors import NotFound
from live.operations import Operation, operation, registry

from base import approvals, cards, operation_words
from base.permissions import VIEW_HOME
from base.schemas.operations import OperationCheckIn, OperationCheckOut


@operation(
    "base.operation.check",
    kind="command",
    repeatable=True,  # It writes nothing (live.database_cut, BASE-F111).
    permission=VIEW_HOME,
    input=OperationCheckIn,
    output=OperationCheckOut,
    not_for_models="system",
)
def check_operation(ctx: OperationContext, data: OperationCheckIn) -> dict:
    """Says whether a write would be refused, without running it, and why. It is refused when its data do not fit what it
    takes or when its app already knows it cannot be done: a record that is not there, a time that cannot be booked.

    One that is not refused says too the data of its card, when its app says them in its own words: the sentence to read
    out to a customer, the apps that go off with another, the change of a charge in cash."""
    op = registry.get(data.operation)
    if op is None or op.kind != "command":
        raise NotFound(f'There is no write "{data.operation}".', code="base.operation_missing")
    refused = shared.invalid_arguments(op, data.input) or cards.checked(ctx, op, data.input)
    if refused is None or (refused.outcome == "refused" and approvals.asks_a_manager(ctx, op)):
        # The approval a manager gives on the card brings the permission the check lacked.
        return {"refused": None, "said": _said(ctx, op, data.input)}
    error = json.loads(refused.content)["error"]
    return {"refused": {"outcome": refused.outcome, **error, "approved_as": _approved_as(ctx, op, refused.outcome)}, "said": None}


def _said(ctx: OperationContext, op: Operation, arguments: dict) -> list[dict] | None:
    """The data of the card of ``op`` as its app declares them (``confirm=Confirm(summary=…, items=…)``), read as the
    person; ``None`` when it declares none or this person may not do it. A datum of the system is left out, and a file
    the person attached goes without its content, which the page has with its name."""
    if not (op.confirmation.summary or op.confirmation.items) or not _may_confirm(ctx, op):
        return None
    files = {name for name, prop in shared.input_schema(op)["properties"].items() if prop.get("attached_file")}
    taken = {name: "" if name in files else value for name, value in arguments.items()}
    words = operation_words.words_of(op.name)
    fields = cards.card(op, taken, ctx.language, ctx)["fields"]
    return [field for field in fields if not words.get(field["name"], {}).get("hidden")]


def _may_confirm(ctx: OperationContext, op: Operation) -> bool:
    return op.permission is None or ctx.has(op.permission) or approvals.asks_a_manager(ctx, op)


def approved_as(op: Operation) -> str | None:
    """The write that does the same as ``op`` with a manager's approval, as its app declares it
    (``confirm=Confirm(approved_as="<app>.<entity>.<a command>")``)."""
    return op.confirmation.approved_as


def _approved_as(ctx: OperationContext, op: Operation, outcome: str) -> str | None:
    door = approved_as(op)
    return door if door and outcome == "refused" and approvals.asks_a_manager(ctx, registry[door]) else None
