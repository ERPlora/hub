"""Marking the customer's allergy on a line of an open check before it is sent to the kitchen."""

from live.context import OperationContext
from live.operations import operation

from apps.sale.schemas.line_allergy import OrderSetLineAllergyIn
from apps.sale.schemas.orders import OrderOut
from apps.sale.services.orders import _open_order, _out, _pending_line, _touch


@operation(
    "sale.order.set_line_allergy",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.add_sale",
    input=OrderSetLineAllergyIn,
    output=OrderOut,
)
def set_line_allergy(ctx: OperationContext, data: OrderSetLineAllergyIn) -> dict:
    """Marks a guest's allergy on their dish: every allergen of the fourteen they must not eat (gluten for a celiac).

    The line is of an open check and not yet sent to the kitchen. An empty list takes it off. The kitchen gets it with
    the dish, and the check says which of them the dish contains. It is not health data of the customer's card and
    needs no consent of theirs."""
    order = _open_order(data.order_id)
    line = _pending_line(order, data.line_id)
    if line.allergy != data.allergy:
        line.allergy = data.allergy
        line.save(update_fields=["allergy", "updated_at"])
        _touch(ctx, order)
    return _out(order)
