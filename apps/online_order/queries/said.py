"""The table whose QR code a regeneration changes, found by the words a person said as the regeneration finds it: the
assistant's card names the table found, and the regeneration checks it with this read before its card. No tool and no
route."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.table.schemas.said import TableFoundOut
from apps.table.schemas.tables import TableRefIn
from base.operations import call


@operation(
    "online_order.qr_code.table",
    kind="query",
    permission="online_order.change_qr_code",
    input=TableRefIn,
    output=TableFoundOut,
    ai=INTERNAL,
)
def find_qr_table(ctx: OperationContext, data: TableRefIn) -> dict:
    """Read in Tables with the permission of whoever asks, as the regeneration reads it."""
    table = call(ctx, "table.table.get", data.model_dump(exclude_none=True))
    return {"id": table.id, "label": table.label, "zone_name": table.zone_name}
