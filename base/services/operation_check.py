"""What a write would refuse, asked before the assistant of the browser shows its card (``base.operation.check``).

A command only because the data of a write travel in the body of a POST, never in an address: it writes nothing."""

import json

from live import assistant as shared
from live.context import OperationContext
from live.errors import NotFound
from live.operations import Hidden, Operation, operation, registry

from base import approvals
from base.assistant import cards
from base.permissions import VIEW_HOME
from base.schemas.operations import OperationCheckIn, OperationCheckOut


@operation(
    "base.operation.check",
    kind="command",
    repeatable=True,  # It writes nothing (live.database_cut, BASE-F111).
    permission=VIEW_HOME,
    input=OperationCheckIn,
    output=OperationCheckOut,
    ai=Hidden(reason="system"),
)
def check_operation(ctx: OperationContext, data: OperationCheckIn) -> dict:
    """Why the write would refuse its data, as far as it is known before it runs: they do not fit its input, or a read
    its app declares as its check refuses them, run as the person."""
    op = registry.get(data.operation)
    if op is None or op.kind != "command":
        raise NotFound(f'There is no write "{data.operation}".', code="base.operation_missing")
    refused = shared.invalid_arguments(op, data.input) or cards.checked(ctx, op, data.input)
    if refused is None or (refused.outcome == "refused" and approvals.asks_a_manager(ctx, op)):
        # The approval a manager gives on the card brings the permission the check lacked.
        return {"refused": None}
    error = json.loads(refused.content)["error"]
    return {"refused": {"outcome": refused.outcome, **error, "approved_as": _approved_as(ctx, op, refused.outcome)}}


def approved_as(op: Operation) -> str | None:
    """The write that does the same as ``op`` with a manager's approval, as its app declares it
    (``ai={"approved_as": "<app>.<entity>.<a command>"}``)."""
    return op.ai.get("approved_as") if isinstance(op.ai, dict) else None


def _approved_as(ctx: OperationContext, op: Operation, outcome: str) -> str | None:
    door = approved_as(op)
    return door if door and outcome == "refused" and approvals.asks_a_manager(ctx, registry[door]) else None
