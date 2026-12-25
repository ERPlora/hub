"""An order the customer sends, priced: each line as the menu prices it today (``priced_lines``), and what they come to
as the till charges them (``charged``). When the business's prices do not carry the VAT, that is Sales' own valuation
of the same lines the order puts on its check when it is accepted (``sale.checkout.preview``, which writes nothing): the
customer is shown what the till charges, to the cent. A delivery's charge is a line of its own."""

from dataclasses import replace

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict

from apps.online_order.measures import PORTION, Measure, amount, measure_of, units
from apps.online_order.models import OrderLine
from apps.online_order.models_delivery import DELIVERY_TAX
from apps.online_order.refused_line import on_line
from apps.online_order.sale_check import sale_line_input
from apps.online_order.schemas import SendLineIn
from apps.sale.queries.order_lines import menu_with_dish_options
from base.apps_on import active_apps
from base.catalog_groups import every_row
from base.operations import call, prices_carry_tax
from base.printable_text import printable

#: The most menus a page of ``combo.combo.for_sale`` gives.
COMBO_PAGE = 50
#: What valuing the lines adds to the caller's: reading Sales' valuation, and a delivery's charge as an open line, the
#: same that accepting the order puts on the check.
CHARGE_READS = frozenset({"sale.view_sale", "sale.sell_open_price"})

NOT_ON_MENU = _("This is no longer on the menu: take it out of your order and send it again.")


def _not_on_menu(index: int) -> Conflict:
    message = str(NOT_ON_MENU)
    return Conflict(message, code="online_order.not_on_menu", fields={f"lines.{index}": message})


def _dish(
    caller: OperationContext, index: int, line: SendLineIn, dishes: dict, known: dict
) -> tuple[OrderLine, Measure]:
    """A dish of the menu at its price, its options valued by Modifiers (which checks each group's rules), and how it
    is measured by Inventory's units ``known``."""
    dish = dishes.get(line.product_id)
    if dish is None:
        raise _not_on_menu(index)
    picks = []
    if line.option_ids or "modifier" in active_apps(caller.scope):
        resolved = call(
            caller,
            "modifier.selection.resolve",
            {"product_id": str(dish.id), "option_ids": [str(option) for option in line.option_ids]},
            unavailable=_not_on_menu(index),
        )
        picks = [
            {"option_id": str(pick.option_id), "name": pick.name, "price_delta": pick.price_delta}
            for pick in resolved.picks
        ]
    unit_price = dish.price + sum(pick["price_delta"] for pick in picks)
    measure = measure_of(dish, known)
    return OrderLine(product_id=dish.id, name=dish.name, unit=measure.unit, unit_price=unit_price, picks=picks), measure


def _set_menu(
    caller: OperationContext, index: int, line: SendLineIn, set_menus: dict, channel: str
) -> tuple[OrderLine, Measure]:
    """A set menu on sale, priced by Menus and combos with its supplements (which checks each course's rules) and its
    dishes' options valued by Modifiers (which checks each group's rules), as Sales prices it when it is accepted."""
    combo = set_menus.get(line.combo_id)
    if combo is None:
        raise _not_on_menu(index)
    choices = [{"option_id": str(choice.option_id), "quantity": choice.quantity} for choice in line.choices]
    resolved = call(caller, "combo.combo.resolve", {"id": str(combo.id), "choices": choices, "channel": channel})
    chosen = {str(choice.option_id): [str(option) for option in choice.option_ids] for choice in line.choices}
    priced = menu_with_dish_options(caller, resolved.model_dump(mode="json"), chosen, channel=channel)
    picks = [_menu_dish(dish) for dish in priced["components"]]
    return OrderLine(combo_id=combo.id, name=combo.name, unit_price=priced["amount"], picks=picks), PORTION


def _menu_dish(dish: dict) -> dict:
    """A dish of a set menu as the order keeps it: its course, how many and its supplement, and its options if any."""
    pick = {
        "option_id": dish["option_id"],
        "name": dish["product_name"],
        "course": dish["group_name"],
        "quantity": dish["quantity"],
        "price_delta": dish["price_delta"],
    }
    if dish["options"]:
        pick["options"] = [{key: option[key] for key in ("option_id", "name", "price_delta")} for option in dish["options"]]
    return pick


def _printable_note(note: str) -> str:
    """The customer's kitchen note without control characters but the line feed (a tab becomes a space). The note is
    printed on the kitchen chit, and a printer reads ``ESC``, ``GS`` and the rest as the start of a command: a customer
    ordering from a table's QR with no session could otherwise type the bytes that open the cash drawer, cut the paper
    or reset the printer. The printing device strips them too; this is the server's layer, so a note saved here is
    already clean."""
    return printable(note).replace("\t", " ")


def priced_lines(caller: OperationContext, lines: list[SendLineIn], channel: str) -> tuple[list[OrderLine], int]:
    """Each line as the menu prices it today, as the till keeps it (without the VAT when the business's prices do not
    carry it), and what their amounts add up to; the first one the menu does not offer, or whose quantity it does not
    sell, refuses the order."""
    dishes, known, set_menus = {}, {}, {}
    if any(line.product_id for line in lines):
        shown = every_row(caller, "inventory.product.list_for_sale", show_on_website=True)
        dishes, known = {row.id: row for row in shown}, units(caller)
    if any(line.combo_id for line in lines) and "combo" in active_apps(caller.scope):
        set_menus = {row.id: row for row in every_row(caller, "combo.combo.for_sale", page_size=COMBO_PAGE)}
    priced, total = [], 0
    for index, line in enumerate(lines):
        with on_line(index):
            own, measure = (
                _dish(caller, index, line, dishes, known)
                if line.product_id
                else _set_menu(caller, index, line, set_menus, channel)
            )
        total += amount(index, line.quantity, own.unit_price, measure)
        own.position, own.quantity, own.notes = index, line.quantity, _printable_note(line.notes)
        priced.append(own)
    return priced, total


def charged(caller: OperationContext, lines: list[OrderLine], dishes: int, delivery_fee: int = 0) -> int:
    """What ``lines``, whose amounts add up to ``dishes``, and ``delivery_fee`` at the delivery tax come to as the till
    charges them. While the business's prices carry the tax the till charges each line its amount, so it is their sum;
    otherwise the till adds the tax once on each rate's lines, and Sales values them."""
    if prices_carry_tax(caller):
        return dishes + delivery_fee
    asked: dict[str, list] = {"lines": [], "combo_lines": [], "open_lines": []}
    for line in lines:
        kind, fields = sale_line_input(line)
        asked["lines" if kind == "product" else "combo_lines"].append(fields)
    if delivery_fee:
        asked["open_lines"].append({"quantity": 1, "unit_price": delivery_fee, "tax_category_key": DELIVERY_TAX})
    valuer = replace(caller, permissions=caller.permissions | CHARGE_READS)
    return call(valuer, "sale.checkout.preview", asked).total
