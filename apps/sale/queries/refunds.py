"""The refunds of a sale and what is left to refund of it; and a refund by its id, as Invoicing names it."""

from decimal import Decimal

from django.db.models import Sum
from django.db.models.functions import Coalesce
from django.utils import translation
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.sale.models.refunds import Refund
from apps.sale.models.sales import Sale
from apps.sale.queries.checkout_steps import also_returned
from apps.sale.queries.payment_methods import method_display_name
from apps.sale.queries.records import REFUND_NOT_FOUND
from apps.sale.queries.sales import returned_by_line, visible_sale
from apps.sale.schemas.refunds import (
    RefundByKeyIn,
    RefundByKeyOut,
    RefundDetailOut,
    RefundListOut,
    RefundOptionsOut,
    RefundRefIn,
)
from apps.sale.schemas.sales import SaleRefIn
from base.business import currency_decimals


def tender_options(sale: Sale) -> list[dict]:
    """One row per tender of ``sale``, always: what it charged, gave back and has left, and whether
    the money can go back through its own method."""
    rows = []
    for payment in sale.payments.select_related("method").order_by("position", "id"):
        refunded = payment.refunds.aggregate(total=Coalesce(Sum("amount"), 0))["total"]
        remaining = payment.amount - refunded
        if remaining <= 0:
            refundable, reason = False, "already_refunded"
        elif not payment.method.is_active:
            refundable, reason = False, "method_unavailable"
        else:
            refundable, reason = True, ""
        rows.append(
            {
                "payment_id": payment.id,
                "position": payment.position,
                "method_id": payment.method_id,
                "method_name": method_display_name(payment.method_name),
                "method_type": payment.method_type,
                "charged": payment.amount,
                "refunded": refunded,
                "remaining": remaining,
                "refundable": refundable,
                "reason": reason,
            }
        )
    return rows


@operation(
    "sale.refund.options",
    kind="query",
    permission="sale.view_sale",
    input=SaleRefIn,
    output=RefundOptionsOut,
    expose_api=True,
)
def refund_options(ctx: OperationContext, params: SaleRefIn) -> dict:
    """What a sale can still give back, read before sale.sale.refund: per tender and per line, what was charged, what
    already went back and what is left.

    Each tender says whether it can go back through its own method; and what else goes back when nothing is left to
    refund (the sale's tip)."""
    sale = visible_sale(ctx, params.sale_id, params.sale)
    returned = returned_by_line(sale)
    with translation.override(ctx.language):
        return {
            "sale_id": sale.id,
            "number": sale.number,
            "status": sale.status,
            "currency": sale.currency,
            "currency_decimals": currency_decimals(sale.currency),
            "total": sale.total,
            "refunded_total": sale.refunded_total,
            "refundable_total": sale.refundable_total,
            "tenders": tender_options(sale),
            "lines": [
                {
                    "line_id": line.id,
                    "name": line.name,
                    "unit": line.unit,
                    "quantity": line.quantity,
                    "returned": returned.get(line.id, Decimal(0)),
                    "left": line.quantity - returned.get(line.id, Decimal(0)),
                    "line_total": line.line_total,
                    "is_gift": line.is_gift,
                    "paid_by_voucher": line.paid_by_voucher,
                    "voucher_name": line.voucher_name,
                }
                for line in sale.lines.order_by("position", "id")
            ],
            "also_returned": also_returned(ctx, sale.id),
        }


def refund_row(refund: Refund) -> dict:
    return {
        "id": refund.id,
        "sale_id": refund.sale_id,
        "total": refund.total,
        "reason": refund.reason,
        "note": refund.note,
        "created_at": refund.created_at,
        "created_by": refund.created_by,
        "invoice_status": refund.invoice_status,
        "invoice_number": refund.invoice_number,
        "invoice_type": refund.invoice_type,
    }


@operation(
    "sale.refund.list",
    kind="query",
    permission="sale.view_sale",
    input=SaleRefIn,
    output=RefundListOut,
    expose_api=True,
)
def list_refunds(ctx: OperationContext, params: SaleRefIn) -> dict:
    """Lists the refunds of a sale, newest first, with their amount, reason and who made them; sale.sale.list finds
    the sale."""
    sale = visible_sale(ctx, params.sale_id, params.sale)
    return {
        "rows": [
            refund_row(refund) for refund in sale.refunds.order_by("-created_at", "-id")
        ]
    }


@operation(
    "sale.refund.by_idempotency_key",
    kind="query",
    permission="sale.view_sale",
    input=RefundByKeyIn,
    output=RefundByKeyOut,
    expose_api=True,
)
def refund_by_key(ctx: OperationContext, params: RefundByKeyIn) -> dict:
    """The refund recorded with a refund attempt's key, if any: a retry whose answer was lost recovers it instead of
    refunding twice."""
    refund = Refund.objects.filter(idempotency_key=params.idempotency_key).first()
    return {
        "found": refund is not None,
        "refund": refund_row(refund) if refund else None,
    }


@operation(
    "sale.refund.get",
    kind="query",
    # Declared by no role: only the system context (``*``) holds it, as Invoicing names a refund it rectifies.
    permission="sale.read_refund",
    input=RefundRefIn,
    output=RefundDetailOut,
)
def get_refund(ctx: OperationContext, params: RefundRefIn) -> dict:
    refund = Refund.objects.select_related("sale").filter(pk=params.refund_id).first()
    if refund is None:
        raise NotFound(str(REFUND_NOT_FOUND), code="sale.refund_not_found")
    return {**refund_row(refund), "sale_number": refund.sale.number, "currency": refund.sale.currency}
