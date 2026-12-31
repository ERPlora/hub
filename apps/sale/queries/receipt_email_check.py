"""What the assistant's card of a receipt's email says and refuses (SALE-F45): which document leaves, of whom and for how
much, refused as the send refuses it (``sent_from``, which both ask)."""

from django.utils import translation
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import INTERNAL, operation

from apps.invoice.queries.emails import DEMO, sender_address
from apps.sale.models.sales import FiscalStatus, Sale
from apps.sale.queries.receipt_emails import NO_REPLY, REASONS, document_kind
from apps.sale.queries.sales import visible_sale
from apps.sale.schemas.receipt_emails import ReceiptEmailCheckOut, SendReceiptEmailIn
from base import business_mail
from base.business import currency_decimals
from base.operations import is_demo_hub

CHECK = "sale.email.check"


def sent_from(ctx: OperationContext, sale: Sale, data: SendReceiptEmailIn) -> str:
    """The business's own address it leaves from (empty: ERPlora's), once it may leave from there to ``data.to``."""
    with translation.override(ctx.language):
        if is_demo_hub(ctx.scope):
            raise Conflict(str(DEMO), code="sale.email_demo")
        if sale.invoice_status == FiscalStatus.PENDING:
            raise Conflict(str(REASONS["sale.document_pending"]), code="sale.document_pending")
        if data.send_from:
            return sender_address(ctx, data.send_from, "sale")
        if not business_mail.reply_address(ctx.scope):
            raise Conflict(str(REASONS[NO_REPLY]), code=NO_REPLY)
        if not business_mail.is_member(ctx.scope, data.to):
            refused = str(business_mail.NOT_ONE_OF_US)
            raise InvalidPayload(refused, fields={"to": refused})
    return ""


def document_name(sale: Sale) -> str:
    """The sale's document as its email calls it, in the active language: «Receipt TICKET-2026-000001»."""
    return f"{document_kind(sale)} {sale.invoice_number or sale.number}"


@operation(
    CHECK,
    kind="query",
    permission="sale.view_sale",
    input=SendReceiptEmailIn,
    output=ReceiptEmailCheckOut,
    ai=INTERNAL,
)
def check_email(ctx: OperationContext, params: SendReceiptEmailIn) -> dict:
    sale = visible_sale(ctx, params.sale_id, params.sale)
    sent_from(ctx, sale, params)
    with translation.override(ctx.language):
        return {
            "id": sale.id,
            "document": document_name(sale),
            "customer": sale.customer_name,
            "total": sale.total,
            "currency": sale.currency,
            "currency_decimals": currency_decimals(sale.currency),
        }
