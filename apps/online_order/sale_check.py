"""How an online order's lines enter a check of Sales, a table's or an order ahead's: each by its ids, so Sales prices
it, and then the check's round to the kitchen."""

from live.context import OperationContext

from apps.online_order.models import OrderLine
from apps.online_order.refused_line import on_line
from base.operations import call


def into_sale_check(ctx: OperationContext, check_id, lines: list[OrderLine], channel: str) -> None:
    """Puts ``lines`` into the check ``check_id`` at Sales' prices and sends what it has pending to the kitchen as
    ``channel`` (``dine_in``, ``takeaway`` or ``delivery``)."""
    add_lines(ctx, check_id, lines)
    send_round(ctx, check_id, channel)


def add_lines(ctx: OperationContext, check_id, lines: list[OrderLine]) -> None:
    """Puts ``lines`` into the check ``check_id`` at Sales' prices; what is refused of one names its dish."""
    for index, line in enumerate(lines):
        with on_line(index, line):
            call(ctx, *_sale_line(check_id, line))


def send_round(ctx: OperationContext, check_id, channel: str) -> None:
    """Sends what the check ``check_id`` has pending to the kitchen as ``channel``."""
    call(ctx, "sale.order.fire", {"order_id": str(check_id), "channel": channel})


def _sale_line(check_id, line: OrderLine) -> tuple[str, dict]:
    """The operation of Sales that adds ``line`` to the check, and its input: the dish or the set menu by its ids."""
    kind, fields = sale_line_input(line)
    name = "sale.order.add_line" if kind == "product" else "sale.order.add_combo_line"
    return name, {"order_id": str(check_id), **fields}


def sale_line_input(line: OrderLine) -> tuple[str, dict]:
    """``line`` as Sales takes it, ``product`` (a dish with its options) or ``combo`` (a set menu with its dishes), by
    their ids: the same for putting it on a check and for valuing it."""
    common = {"quantity": line.quantity, "notes": line.notes}
    if line.product_id:
        options = [pick["option_id"] for pick in line.picks]
        return "product", {**common, "product_id": str(line.product_id), "option_ids": options}
    choices = [
        {"option_id": pick["option_id"], "quantity": pick["quantity"], "option_ids": _option_ids(pick)}
        for pick in line.picks
    ]
    return "combo", {**common, "combo_id": str(line.combo_id), "choices": choices}


def _option_ids(dish: dict) -> list[str]:
    """The options chosen for a dish of a set menu; none on an order sent before a dish could have them."""
    return [option["option_id"] for option in dish.get("options", [])]
