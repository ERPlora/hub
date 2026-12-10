"""Whether a table's check may be paid by card now, and how a payment a phone started is going. Sales is read by its
operations, with its reading permission and Menus' added to the page's visitor for those calls alone."""

from dataclasses import replace
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.redsys.apps import PAY
from apps.redsys.models import Environment, Payment, Settings
from apps.redsys.queries.settings import current_settings, on_production, ready
from apps.redsys.schemas.payments import OfferIn, OfferOut, StatusIn, StatusOut
from base.operations import business_currency, call

#: What Redsys's form charges in: the euro (978).
EURO = "EUR"
#: What reading the check adds to the page's visitor: Sales values each set menu of the check again with Menus.
SALE_READS = frozenset({"sale.view_sale", "combo.view"})
PAYMENT_NOT_FOUND = _("That payment does not exist.")


def usable(settings: Settings) -> bool:
    """Whether a table may pay with ``settings`` here: from the table, with all a payment is signed with, and never with
    the live environment outside production, where it can only be a copy of production's."""
    live_here = settings.environment == Environment.TEST or on_production()
    return settings.table_payments and live_here and ready(settings)


def _line(line) -> dict:
    return {
        "id": line.order_line_id,
        "name": line.name,
        "quantity": line.quantity,
        "unit": line.unit,
        "modifiers": line.modifiers,
        "components": line.components,
        "is_child": line.is_child,
        "amount": line.line_total,
    }


def _check(ctx: OperationContext, order_id: UUID, refused: dict) -> dict:
    reader = replace(ctx, permissions=ctx.permissions | SALE_READS)
    if call(reader, "sale.pos_settings.get", {}).require_customer:
        return refused | {"reason": "customer_required"}
    check = call(reader, "sale.order.get", {"order_id": str(order_id)})
    refused = refused | {"title": check.label}
    if check.status != "open":
        return refused | {"reason": "paid" if check.status == "completed" else "closed"}
    valued = call(reader, "sale.checkout.preview", {"order_id": str(order_id)}) if check.lines else None
    if valued is None or valued.total <= 0:
        return refused | {"reason": "paid"}
    lines = [_line(line) for line in valued.lines]
    found = {"version": valued.order_version, "lines": lines, "discount": valued.ticket_discount_amount}
    return refused | found | {"payable": True, "reason": None, "total": valued.total}


def assessed(ctx: OperationContext, order_id: UUID) -> dict:
    """The check ``order_id`` with what is left to charge and its total, or why its table may not pay it now."""
    currency = business_currency(ctx.scope)
    refused = {"payable": False, "order_id": order_id, "title": "", "version": None, "lines": [], "discount": 0}
    refused |= {"total": 0, "currency": currency}
    if not usable(current_settings()):
        return refused | {"reason": "off"}
    if currency != EURO:
        return refused | {"reason": "currency"}
    return _check(ctx, order_id, refused)


@operation(
    "redsys.payment.offer",
    kind="query",
    permission=PAY,
    input=OfferIn,
    output=OfferOut,
    ai=INTERNAL,
)
def offer(ctx: OperationContext, data: OfferIn) -> dict:
    return assessed(ctx, data.order_id)


@operation(
    "redsys.payment.status",
    kind="query",
    permission=PAY,
    input=StatusIn,
    output=StatusOut,
    ai=INTERNAL,
)
def payment_status(ctx: OperationContext, data: StatusIn) -> dict:
    payment = Payment.objects.filter(pk=data.id).first()
    if payment is None:
        raise NotFound(str(PAYMENT_NOT_FOUND), code="redsys.payment_not_found")
    said = {"id": payment.id, "order_id": payment.order_id, "status": payment.status, "amount": payment.amount}
    return said | {"started_at": payment.created_at}
