"""The customer a write of another app takes by what a person said of them, found as Customers finds them (BASE-F97):
what the assistant's card of that write names, and what the write checks with before its card. Each app reads it from
a read of its own, since a write checks only with reads of its own app."""

from uuid import UUID

from live.context import OperationContext
from live.operations import get
from live.permissions import refusal

from .reads import find_customer

#: What a write that names no customer finds.
NOTHING_SAID = {"id": None, "name": ""}


def said_customer(
    ctx: OperationContext, customer_id: UUID | None, reference: str | None, *, put_by: str | None = None
) -> dict:
    """The customer ``customer_id`` or the words ``reference`` name (their name, phone or email), as ``find_customer``
    finds them for ``ctx``; nobody when nothing is said. ``put_by``: the operation of Customers through which the write
    puts the customer on its record, when it leaves out one Customers refuses and goes on without: whoever may not run
    it hears so here, before any card names a customer."""
    if customer_id is None and not reference:
        return NOTHING_SAID
    if put_by is not None:
        permission = get(put_by).permission
        if not ctx.has(permission):
            raise refusal(permission)
    customer = find_customer(ctx, customer_id, reference)
    return {"id": customer.pk, "name": customer.name}
