"""Write operations of the demo app: one operation = one transaction, with its event in the outbox.

Every write locks the item's row first, so two writes on the same item never interleave (and two
lines added at once never share a position).
"""

from django.db.models import Max
from django.utils.translation import gettext_lazy as _
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.demo import events
from apps.demo.models import Item, ItemLine
from apps.demo.queries import find_item, load_detail
from apps.demo.schemas import DeletedOut, ItemDetailOut, ItemIn, ItemPatchIn, ItemRefIn, LineIn

ITEM_DONE = _("This item is closed: open it to add lines.")


@operation(
    "demo.item.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="demo.manage",
    input=ItemIn,
    output=ItemDetailOut,
)
def create_item(ctx: OperationContext, data: ItemIn) -> Item | None:
    """Creates a demo item with its name and, if given, its status (open when not sent) and a note.

    It starts without lines, which demo.item.add_line adds. Answers the new item as demo.item.detail reads it."""
    item = Item.objects.create(**data.model_dump())
    record_event(ctx, events.ITEM_CREATED, {"id": str(item.id)})
    return load_detail(item.id)


@operation(
    "demo.item.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="demo.manage",
    input=ItemPatchIn,
    output=ItemDetailOut,
    confirm=Confirm(check="demo.item.detail"),
)
def update_item(ctx: OperationContext, data: ItemPatchIn) -> Item | None:
    """Changes a demo item, found by its id or its name, only in the fields sent: its name, its status or its note.

    A `null` leaves a field as it is; `done` closes the item to new lines and `open` reopens it. When nothing changes,
    no event is announced."""
    item = find_item(data, lock=True)
    sent = data.model_dump(exclude_unset=True, exclude_none=True, exclude={"id", "called"})
    changes = {field: value for field, value in sent.items() if getattr(item, field) != value}
    if changes:
        for field, value in changes.items():
            setattr(item, field, value)
        item.save(update_fields=[*changes, "updated_at"])
        record_event(ctx, events.ITEM_UPDATED, {"id": str(item.id)})
    return load_detail(item.id)


@operation(
    "demo.item.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="demo.manage",
    input=ItemRefIn,
    output=DeletedOut,
    confirm=Confirm(risk="high", check="demo.item.detail"),
)
def delete_item(ctx: OperationContext, data: ItemRefIn) -> dict:
    """Deletes a demo item, found by its id or its name, together with all its lines; it cannot be undone.

    Answers the id of the item deleted."""
    item = find_item(data, lock=True)
    item_id = item.id  # ``delete()`` leaves the instance without its primary key
    item.delete()
    record_event(ctx, events.ITEM_DELETED, {"id": str(item_id)})
    return {"id": item_id}


@operation(
    "demo.item.add_line",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="demo.manage",
    input=LineIn,
    output=ItemDetailOut,
    confirm=Confirm(check="demo.item.detail"),
)
def add_line(ctx: OperationContext, data: LineIn) -> Item | None:
    """Adds a line, a text and a quantity above zero, at the end of an open demo item found by its id or its name.

    Sending the same `client_line_id` again returns the item as it is, without a second line. That repeat is checked
    before the status: a retry of a line that already went in must not be refused because the item was closed since
    (the client would roll back a line the server has). Otherwise a done item refuses new lines with a 409."""
    item = find_item(data, lock=True)
    if data.client_line_id is not None and item.lines.filter(client_line_id=data.client_line_id).exists():
        return load_detail(item.id)
    if item.status == Item.Status.DONE:
        raise Conflict(ITEM_DONE, code="demo.item_done")
    last = item.lines.aggregate(last=Max("position"))["last"] or 0
    line = ItemLine.objects.create(
        item=item, text=data.text, qty=data.qty, position=last + 1, client_line_id=data.client_line_id
    )
    item.save(update_fields=["updated_at"])  # the item moves up the list
    record_event(ctx, events.ITEM_LINE_ADDED, {"id": str(item.id), "line_id": str(line.id)})
    return load_detail(item.id)
