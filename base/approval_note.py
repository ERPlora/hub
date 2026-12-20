"""What a manager may approve, done by whoever may do it themselves, goes on the record of approvals (BASE-F85).

``LIVE["after_command"]`` calls :func:`note` inside every command's own transaction, once its body ran: the row is
applied with the command or not at all. What a pass let through, and what that asked of other apps on the way, is on the
record already (``base.approval.spend``). A person and an API key are noted, the platform and an automation are not. A
command that recorded no event did nothing (the answer given again to a request repeated with its key): neither is it.
Nor is what an app asks of another on the way (``base.operations.call``): it is part of the action that asked for it,
and the permission it ran with may be one the app lent for that step (Online orders' delivery charge, at Sales' open
price), never the person's own.

An ordinary command that does the manager's action itself for whoever may (the till deletes every check with
``sale.order.void`` and opens a new one with its open-price line in it) asks :func:`own_right` instead of the permission:
the same answer, and the same row as the manager's command would leave.
"""

from live.context import OperationContext
from live.operations import Operation, current_operation, get, pending_events
from ninja import Schema

from base.approvals import approval_of, figures_of, label_of
from base.operations import asked_on_the_way
from base.services.approvals import note_own_right


def note(op: Operation, ctx: OperationContext, data: Schema) -> None:
    """Note ``op``, which just ran for ``ctx``, if a manager may approve it and whoever ran it needed no approval."""
    if label_of(op) is None or approval_of(ctx) is not None or asked_on_the_way():
        return
    if getattr(ctx.actor, "is_authenticated", False) and pending_events():
        note_own_right(ctx, op, figures_of(op, data))


def own_right(ctx: OperationContext, name: str, figures: dict | None = None) -> bool:
    """Whether ``ctx``'s person may do what the manager's command ``name`` does; when they may and the command at work
    does it for them, it goes on the record as ``name`` with ``figures``, in this transaction."""
    op = get(name)
    if not ctx.has(op.permission):
        return False
    if _done_here(ctx, op):
        note_own_right(ctx, op, figures or {})
    return True


def _done_here(ctx: OperationContext, op: Operation) -> bool:
    """Whether the command at work does ``op``'s action by its person's own right: not a read, not ``op`` itself (it
    is noted once, by :func:`note` or by its pass), not on the way of another action, not the platform, and not with
    the permission a manager's pass lent to this very request."""
    running = current_operation.get()
    approval = approval_of(ctx)
    return (
        running is not None
        and running.kind == "command"
        and running.name != op.name
        and label_of(op) is not None
        and not asked_on_the_way()
        and (approval is None or approval.permission != op.permission)
        and getattr(ctx.actor, "is_authenticated", False)
    )
