"""Refunds of the Sales app, as an invoice names them: Sales reads the refund, asked by name (``sale.refund.get``); and
what their rectifying invoices took off, which Sales' figures take off as the Home's income does."""

from dataclasses import replace
from uuid import UUID

from babel.numbers import get_currency_precision
from django.db.models import Sum
from django.db.models.functions import Coalesce
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import get, operation

from apps.invoice.models import Invoice
from apps.invoice.schemas.refunds import RefundGetIn, RefundOut
from base.business import money_text
from base.operations import call

REFUND_NOT_FOUND = _("That refund does not exist.")
REFUND_GET = "sale.refund.get"


@operation(
    "invoice.refund.get",
    kind="query",
    permission="invoice.view_invoice",
    input=RefundGetIn,
    output=RefundOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which rectifying invoice does the refund of sale 20261103-0012 have?",
                "what was given back in the refund of sale 20261103-0012?",
                "which rectifying invoice came from the reimbursement of sale 20261103-0012?",
            ),
            "es": (
                "¿qué rectificativa tiene la devolución de la venta 20261103-0012?",
                "¿qué se devolvió en la venta 20261103-0012 y con qué factura?",
                "¿qué rectificativa salió del reintegro de la venta 20261103-0012?",
            ),
        },
        "description": "Name a refund of the Sales app by its id: the sale it gives back, what it gave back and the "
        "number of its rectifying invoice, if issued."
    },
)
def get_refund(ctx: OperationContext, params: RefundGetIn) -> dict:
    """Name a refund of the Sales app by its id: the sale it gives back, what it gave back and the number of its
    rectifying invoice, if issued."""
    as_platform = replace(ctx, permissions=ctx.permissions | {get(REFUND_GET).permission})
    try:
        refund = call(as_platform, REFUND_GET, {"refund_id": params.refund_id})
    except NotFound:
        # Invoicing's own 404, the one its screens and its API callers already know.
        raise NotFound(str(REFUND_NOT_FOUND), code="invoice.refund_not_found") from None
    with translation.override(ctx.language):
        given_back = money_text(refund.total, refund.currency)
    return {
        "id": refund.id,
        "sale_id": refund.sale_id,
        "sale_number": refund.sale_number,
        "total": refund.total,
        "currency": refund.currency,
        "currency_decimals": get_currency_precision(refund.currency),
        "invoice_number": refund.invoice_number,
        "label": f"{refund.sale_number} · {given_back}",
    }


def taken_off(refund_ids) -> tuple[int, int]:
    """The base and the tax, in cents, that the rectifying invoices of the Sales refunds ``refund_ids`` (ids, or a
    query of them) took off, the same documents the Home's income adds up. The refunds are those of the sales the
    caller's figures count, so their documents are not filtered again by whose an invoice is. A refund whose
    rectifying invoice is not issued yet takes off nothing until it is."""
    figures = _rectifying(refund_ids).aggregate(base=Coalesce(Sum("base_amount"), 0), tax=Coalesce(Sum("tax_amount"), 0))
    return -figures["base"], -figures["tax"]


def taken_off_each(refund_ids) -> dict[UUID, tuple[int, int]]:
    """What ``taken_off`` adds up, refund by refund: the base and the tax each of ``refund_ids`` took off, by refund;
    one whose rectifying invoice is not issued yet is not there."""
    rows = _rectifying(refund_ids).values_list("source_refund_id", "base_amount", "tax_amount")
    return {refund_id: (-base, -tax) for refund_id, base, tax in rows}


def _rectifying(refund_ids):
    return Invoice.objects.filter(source_refund_id__in=refund_ids)
