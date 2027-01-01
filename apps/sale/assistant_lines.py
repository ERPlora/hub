"""The assistant's card of a write that sends several lines of a check (``sale.order.open``, ``sale.sale.complete`` and
its manager's door, ``sale.order.add_combo_line``): each line as the check on the till paints it — its product, menu,
service or section by its name, with its modifiers or the dishes of its menu («2× Coffee (Oat milk)»), on the house
and why, its note and who serves it, then its quantity and its price —, every record read as the person reads it, and
what was said in words as the write will find it: a dish inside the menu of its line."""

from collections.abc import Callable
from typing import Any
from uuid import UUID

from live import assistant as shared
from live.assistant import NAMED, label
from live.context import OperationContext
from live.operations import get
from pydantic import ValidationError

from apps.sale.queries.business import business_currency, money_text
from apps.sale.schemas.fields import A_DISH_SAID, A_LINE_SECTION_SAID, A_MENU_SAID, A_PRODUCT_SAID, A_SERVICE_SAID
from apps.sale.schemas.lines import (
    ComboChoiceIn,
    ComboLineFields,
    ComboLineIn,
    LineFields,
    OpenLineIn,
    ProductLineIn,
    ServiceLineIn,
)
from apps.sale.schemas.orders import OrderAddComboLineIn
from base.business import quantity_text

RECORD = "sale.record.get"
CATEGORY = "tax.category.get"
#: The write whose titles a line's data take on the card: every write of lines sends them under the same names.
LINES = "sale.order.open"


class _Unread(Exception):
    """A record the person cannot read, or that is not there: the card counts the lines, never names one by a guess."""


def _name(ctx: OperationContext, by: str, record: UUID) -> str:
    failure, said = shared.run(ctx, get(RECORD), {by: str(record)})
    if failure is not None:
        raise _Unread
    return said.name


def _found(ctx: OperationContext, read: str, data: dict, words: str, name: str = "name") -> str:
    """The ``name`` of what ``read`` finds with ``data``, as the write finds it; ``words`` as said when they find none
    or several (the write refuses them)."""
    failure, said = shared.run(ctx, get(read), data)
    return words if failure is not None else getattr(said, name)


def _said(ctx: OperationContext, mark: dict, words: str, beside: dict | None = None) -> str:
    """What ``words`` name, read as the mark of the datum that says them reads it (``names``), with what it is found
    inside (``beside``): the record the write will find, or the words as said."""
    refers = mark["refers"]
    return _found(ctx, refers["read"], {**(beside or {}), refers["by"]: words}, words, refers["name"][0])


def _with_modifiers(ctx: OperationContext, name: str, option_ids: list[UUID]) -> str:
    if not option_ids:
        return name
    return f"{name} ({', '.join(_name(ctx, 'modifier_id', option) for option in option_ids)})"


def _line(ctx: OperationContext, title: str, line: LineFields, *prices: int) -> str:
    """A line's words: its title; on the house, and why; its note, who serves it, its quantity when sent and its prices."""
    words = [title]
    if line.is_gift:
        gift = str(label(get(LINES), "is_gift", None))
        words.append(f"{gift}: {line.gift_reason}" if line.gift_reason else gift)
    if line.notes:
        words.append(line.notes)
    if line.staff_id is not None:
        words.append(_name(ctx, "staff_id", line.staff_id))
    if "quantity" in line.model_fields_set:
        words.append(quantity_text(line.quantity))
    currency = business_currency(ctx)
    return " · ".join(words + [money_text(price, currency) for price in prices])


def _product(ctx: OperationContext, line: ProductLineIn) -> str:
    if line.product_id is not None:
        name = _name(ctx, "product_id", line.product_id)
    else:
        name = _said(ctx, A_PRODUCT_SAID, line.product)
    return _line(ctx, _with_modifiers(ctx, name, line.option_ids), line)


def _section(ctx: OperationContext, line: OpenLineIn) -> str:
    """What an open price line is called without a name of its own: its section's, else its tax category's."""
    if line.department_id is not None:
        return _name(ctx, "department_id", line.department_id)
    if line.department:
        return _said(ctx, A_LINE_SECTION_SAID, line.department)
    return _found(ctx, CATEGORY, {"key": line.tax_category_key}, line.tax_category_key, "display_name")


def _open(ctx: OperationContext, line: OpenLineIn) -> str:
    return _line(ctx, line.name or _section(ctx, line), line, line.unit_price)


def _service(ctx: OperationContext, line: ServiceLineIn) -> str:
    if line.service_id is not None:
        name = _name(ctx, "service_id", line.service_id)
    else:
        name = _said(ctx, A_SERVICE_SAID, line.service)
    prices = [price for price in (line.unit_price, line.booked_price) if price is not None]
    return _line(ctx, name, line, *prices)


def _dish(ctx: OperationContext, choice: ComboChoiceIn, line: ComboLineFields) -> str:
    """A dish as the check paints it under the menu of its ``line``, found in that menu as the charge will price it: how
    many times when more than one, and its modifiers."""
    if choice.option_id is not None:
        name = _name(ctx, "dish_id", choice.option_id)
    else:
        menu = {"combo_id": line.combo_id, "combo": line.combo, "group": choice.group}
        name = _said(ctx, A_DISH_SAID, choice.product, menu)
    named = _with_modifiers(ctx, name, choice.option_ids)
    return f"{choice.quantity}× {named}" if choice.quantity > 1 else named


def _menu(ctx: OperationContext, line: ComboLineIn) -> str:
    name = _name(ctx, "combo_id", line.combo_id) if line.combo_id is not None else _said(ctx, A_MENU_SAID, line.combo)
    dishes = ", ".join(_dish(ctx, choice, line) for choice in line.choices)
    return _line(ctx, f"{name} · {dishes}" if dishes else name, line)


def _picked(ctx: OperationContext, choice: ComboChoiceIn, line: ComboLineFields) -> str:
    """A dish picked for a menu, with the course it is picked in when the person said it."""
    dish = _dish(ctx, choice, line)
    return f"{dish} · {choice.group}" if choice.group else dish


def _each(say: Callable[[OperationContext, Any], str]) -> Callable[[OperationContext, list], list[str] | None]:
    """Who says a list of lines (``base.cards.card_items``): each line by ``say``; ``None`` when a record of one
    cannot be read, and then the card counts them."""

    def said(ctx: OperationContext, sent: list) -> list[str] | None:
        try:
            return [say(ctx, line) for line in sent]
        except _Unread:
            return None

    return said


#: Who says each list of lines a write of a check sends (``confirm=Confirm(items=CHECK_LINES)``).
CHECK_LINES = {
    "lines": _each(_product),
    "open_lines": _each(_open),
    "service_lines": _each(_service),
    "combo_lines": _each(_menu),
}


def dishes_of_the_menu(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    """The card of a menu added to a check (``confirm=Confirm(summary=…)``): each dish picked, found in that menu, which a list
    of the dishes alone does not hold. As it came when the data do not hold or a dish cannot be read."""
    try:
        line = OrderAddComboLineIn.model_validate(arguments)
        dishes = [_picked(ctx, choice, line) for choice in line.choices]
    except (ValidationError, _Unread):
        return fields
    return [
        {**field, "value": dishes, NAMED: True} if field["name"] == "choices" and dishes else field for field in fields
    ]
