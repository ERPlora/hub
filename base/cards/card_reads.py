"""The reads that draw a write's card (its check, what it will do and the name of each record it takes), run for
whoever may do the write."""

import dataclasses
from typing import Any

from live import assistant as shared
from live.context import OperationContext
from live.operations import Operation


#: The apps whose cards read with the person's own permissions: VeriFactu's code is validated by hand against the
#: AEAT and changes only in a review of its own.
KEEP_THEIR_OWN = frozenset({"verifactu"})


def _lends(write: Operation, read: Operation) -> bool:
    """Whether the card of ``write`` lends its permission to ``read``: a write that names one, reading its own app."""
    if write.kind != "command" or write.permission is None or write.app_label in KEEP_THEIR_OWN:
        return False
    return read.app_label == write.app_label


def for_the_card(ctx: OperationContext, write: Operation, read: Operation) -> OperationContext:
    """``ctx`` to run ``read`` with for the card of ``write``: whoever may do the write reads with the write's
    permission what its own app reads for its card, as Django's admin shows a record to whoever may change it; a read
    of another app asks for its own, and so does every read for whoever may not do the write (one waiting for a
    manager's approval) and for the card of a read."""
    if not _lends(write, read) or not ctx.has(write.permission) or ctx.has(read.permission):
        return ctx
    return dataclasses.replace(ctx, permissions=frozenset(ctx.permissions) | {read.permission})


def run(ctx: OperationContext, write: Operation, read: Operation, data: dict) -> tuple[Any, Any]:
    """``read`` run with ``data`` for the card of ``write``, as ``ctx``'s person (``for_the_card``)."""
    return shared.run(for_the_card(ctx, write, read), read, data)
