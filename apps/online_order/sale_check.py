"""How an online order's lines enter a check of Sales, a table's or a pickup order's: each by its ids, so Sales prices
it, and then the check's round to the kitchen."""

from live.context import OperationContext

from apps.online_order.models import OrderLine
from base.operations import call


def into_sale_check(ctx: OperationContext, check_id, lines: list[OrderLine], channel: str) -> None:
    """Puts ``lines`` into the check ``check_id`` at Sales' prices and sends what it has pending to the kitchen as
    ``channel`` (``dine_in`` or ``takeaway``)."""
    for line in lines:
        call(ctx, *_sale_line(check_id, line))
    call(ctx, "sale.order.fire", {"order_id": str(check_id), "channel": channel})


def _sale_line(check_id, line: OrderLine) -> tuple[str, dict]:
    """The operation of Sales that adds ``line`` to the check, and its input: the dish or the set menu by its ids."""
    common = {"order_id": str(check_id), "quantity": line.quantity, "notes": line.notes}
    if line.product_id:
        options = [pick["option_id"] for pick in line.picks]
        return "sale.order.add_line", {**common, "product_id": str(line.product_id), "option_ids": options}
    choices = [{"option_id": pick["option_id"], "quantity": pick["quantity"]} for pick in line.picks]
    return "sale.order.add_combo_line", {**common, "combo_id": str(line.combo_id), "choices": choices}
