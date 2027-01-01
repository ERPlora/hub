"""The discounts of an open check and of its lines, within what the business allows."""

from decimal import ROUND_HALF_UP, Decimal
from fractions import Fraction

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import AI, operation

from apps.sale import pricing
from apps.sale.models.orders import Order, OrderLine
from apps.sale.models.settings import Settings
from apps.sale.queries.business import authoriser
from apps.sale.queries.line_parts import provisional_total
from apps.sale.queries.settings import current_settings
from apps.sale.schemas.orders import OrderOut, OrderSetDiscountIn, OrderSetLineDiscountIn
from apps.sale.services.orders import _guard_covered, _out, _pending_line, _still_open, _touch

DISCOUNTS_NOT_ALLOWED = _("This business does not allow discounts.")
DISCOUNT_OVER_LIMIT = _(
    "That discount is above what this business allows without a manager's approval."
)
DISCOUNT_OUT_OF_RANGE = _("That discount is bigger than what it comes off.")


def _cap(over_limit: bool, settings: Settings) -> int:
    return 100 if over_limit else settings.max_discount_percent


def keep_discounts_when_joining(source: Order, target: Order, moving: list[OrderLine]) -> None:
    """Joining two checks changes nothing that is owed. Two different ticket percents each move onto the lines of
    their own check, so neither reaches the other's lines; fixed amounts add up, and so does who approved them.
    ``moving`` is changed in memory: whoever moves those lines saves them."""
    if source.discount_percent != target.discount_percent:
        staying = _with_ticket_percent(list(target.lines.live().unpaid()), target)
        OrderLine.objects.bulk_update(staying, ["discount_percent", "discount_approved_by", "line_total"])
        _with_ticket_percent(moving, source)
        target.discount_percent = Decimal(0)
    target.discount_amount += source.discount_amount
    target.discount_approved_by = target.discount_approved_by or source.discount_approved_by
    target.save(update_fields=["discount_percent", "discount_amount", "discount_approved_by", "updated_at"])


def keep_discounts_when_splitting(order: Order, new_order: Order, moving: list[OrderLine]) -> None:
    """Splitting a check changes nothing that is owed: the new check is born with the same ticket percent and who
    approved it, its lines move as they were, and the fixed amount is shared in proportion to what each check keeps."""
    moved = {line.pk for line in moving}
    kept = sum(line.line_total for line in order.lines.live().unpaid() if line.pk not in moved)
    order.discount_amount, new_order.discount_amount = pricing.allocate(
        order.discount_amount, [kept, sum(line.line_total for line in moving)]
    )
    new_order.discount_percent = order.discount_percent
    new_order.discount_approved_by = order.discount_approved_by
    order.save(update_fields=["discount_amount", "updated_at"])
    new_order.save(update_fields=["discount_percent", "discount_amount", "discount_approved_by", "updated_at"])


def _with_ticket_percent(lines: list[OrderLine], order: Order) -> list[OrderLine]:
    """Each line with its check's ticket percent compounded into its own: 10 % on a line already at 10 % is 19 %."""
    if not order.discount_percent:
        return []
    keep = (100 - order.discount_percent) / 100
    for line in lines:
        compounded = 100 - (100 - line.discount_percent) * keep
        line.discount_percent = compounded.quantize(Decimal("0.01"), ROUND_HALF_UP)
        line.discount_approved_by = line.discount_approved_by or order.discount_approved_by
        line.line_total = provisional_total(line)
    return lines


def _set_discount(
    ctx: OperationContext, data: OrderSetDiscountIn, *, over_limit: bool
) -> dict:
    order = _still_open(data.order_id)
    settings = current_settings()
    percent = data.discount_percent
    amount = (
        order.discount_amount if data.discount_amount is None else data.discount_amount
    )
    if (percent > 0 or amount > 0) and not settings.allow_discounts:
        raise Conflict(str(DISCOUNTS_NOT_ALLOWED), code="sale.discounts_not_allowed")
    lines = list(order.lines.live().unpaid())
    gross = sum(
        pricing.half_up(
            Fraction(line.line_total) * (1 - Fraction(percent) / 100)
        )
        for line in lines
        if not line.is_gift
    )
    if amount > gross:
        raise Conflict(
            str(DISCOUNT_OUT_OF_RANGE),
            code="sale.discount_out_of_range",
            fields={"discount_amount": str(DISCOUNT_OUT_OF_RANGE)},
        )
    cap = _cap(over_limit, settings)
    if cap < 100 and (percent > cap or amount > gross * cap // 100):
        raise Conflict(str(DISCOUNT_OVER_LIMIT), code="sale.discount_over_limit")
    order.discount_percent = percent
    order.discount_amount = amount
    order.discount_approved_by = (
        authoriser(ctx) if over_limit and (percent > 0 or amount > 0) else ""
    )
    order.save(
        update_fields=[
            "discount_percent",
            "discount_amount",
            "discount_approved_by",
            "updated_at",
        ]
    )
    _touch(ctx, order)
    return _out(order)


@operation(
    "sale.order.set_discount",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.add_sale",
    input=OrderSetDiscountIn,
    output=OrderOut,
    ai=AI(
        description="Set the ticket discount of an open check spoken of: a percentage (0 removes it) and/or a fixed amount "
        "in cents. Above the business's cap it is refused: only a manager can (sale.order.set_discount_over_limit).",
        risk="high",
        asks={
            "en": (
                "give table 4 a 10% discount",
                "take 5 euros off the bill",
            ),
            "es": (
                "hazle un 10 % de descuento a la cuenta",
                "rebájale 5 € al total",
            ),
        },
    ),
)
def set_discount(ctx: OperationContext, data: OrderSetDiscountIn) -> dict:
    """Sets the ticket discount of an open check: a percentage (0 removes it) and/or a fixed amount in cents.

    Above the business's cap it is refused; a manager sets a bigger one with sale.order.set_discount_over_limit."""
    return _set_discount(ctx, data, over_limit=False)


@operation(
    "sale.order.set_discount_over_limit",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.discount_over_limit",
    input=OrderSetDiscountIn,
    output=OrderOut,
    ai=AI(
        description="The manager's door to the very same ticket discount, for one bigger than the business's cap; the check "
        "remembers who approved it. Never use it for a discount that fits under the cap.",
        risk="high",
        asks={
            "en": (
                "give them 50% off the whole check, I'm authorising it",
                "40% off the bill, above the usual cap",
            ),
            "es": (
                "hazles un 50 % en toda la cuenta, lo autorizo yo",
                "pasa del máximo y ponles un 40 % de descuento",
            ),
        },
    ),
)
def set_discount_over_limit(ctx: OperationContext, data: OrderSetDiscountIn) -> dict:
    """The same ticket discount as sale.order.set_discount, for one bigger than the business's cap, with a manager's
    permission. The check remembers who approved it."""
    return _set_discount(ctx, data, over_limit=True)


def _set_line_discount(
    ctx: OperationContext, data: OrderSetLineDiscountIn, *, over_limit: bool
) -> dict:
    order = _still_open(data.order_id)
    line = _pending_line(order, data.line_id)
    if data.discount_percent != line.discount_percent:
        _guard_covered(line)
    settings = current_settings()
    percent = data.discount_percent
    if percent > 0 and not settings.allow_discounts:
        raise Conflict(str(DISCOUNTS_NOT_ALLOWED), code="sale.discounts_not_allowed")
    if percent > _cap(over_limit, settings):
        raise Conflict(str(DISCOUNT_OVER_LIMIT), code="sale.discount_over_limit")
    line.discount_percent = percent
    line.discount_approved_by = authoriser(ctx) if over_limit and percent > 0 else ""
    line.line_total = provisional_total(line)
    line.save(
        update_fields=[
            "discount_percent",
            "discount_approved_by",
            "line_total",
            "updated_at",
        ]
    )
    _touch(ctx, order)
    return _out(order)


@operation(
    "sale.order.set_line_discount",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.add_sale",
    input=OrderSetLineDiscountIn,
    output=OrderOut,
    ai=AI(
        description="Set the discount (in %, 0 removes it) of a pending line of an open check spoken of. Above the "
        "business's cap it is refused: only a manager can (sale.order.set_line_discount_over_limit).",
        risk="high",
        asks={
            "en": (
                "a 20% discount on the haircut",
                "discount the wine by 10%",
            ),
            "es": (
                "ponle un 20 % de descuento al corte",
                "rebaja el vino un 10 %",
            ),
        },
    ),
)
def set_line_discount(ctx: OperationContext, data: OrderSetLineDiscountIn) -> dict:
    """Sets the discount in % of a pending line of an open check (0 removes it).

    Above the business's cap it is refused; a manager sets a bigger one with sale.order.set_line_discount_over_limit."""
    return _set_line_discount(ctx, data, over_limit=False)


@operation(
    "sale.order.set_line_discount_over_limit",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="sale.discount_over_limit",
    input=OrderSetLineDiscountIn,
    output=OrderOut,
    ai=AI(
        description="The manager's door to the very same line discount, for one bigger than the business's cap; the line "
        "remembers who approved it.",
        risk="high",
        asks={
            "en": (
                "knock 60% off the wine, I'll approve it",
                "the dessert at half price even above the cap",
            ),
            "es": (
                "el vino con un 60 % de descuento, lo apruebo yo",
                "rebaja el postre un 50 % aunque pase del máximo",
            ),
        },
    ),
)
def set_line_discount_over_limit(
    ctx: OperationContext, data: OrderSetLineDiscountIn
) -> dict:
    """The same line discount as sale.order.set_line_discount, for one bigger than the business's cap, with a
    manager's permission. The line remembers who approved it."""
    return _set_line_discount(ctx, data, over_limit=True)
