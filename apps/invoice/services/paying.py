"""Paying (INVOICE-F19): an issued invoice marked as paid.
"""

from django.utils.translation import gettext_lazy as _
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.invoice import events
from apps.invoice.models import Invoice
from apps.invoice.queries.platform_reading import status_of
from apps.invoice.queries.rows import find_invoice
from apps.invoice.schemas.invoices import InvoiceOut, MarkPaidIn
from apps.invoice.services.writes import _detail, _now

CANNOT_MARK_PAID = _(
    "This invoice cannot be marked as paid: only an issued invoice that is not paid yet can be. Nothing was "
    "changed."
)


@operation(
    "invoice.invoice.mark_paid",
    kind="command",
    permission="invoice.add_invoice",
    input=MarkPaidIn,
    output=InvoiceOut,
    confirm=Confirm(check="invoice.invoice.find"),
)
def mark_paid(ctx: OperationContext, data: MarkPaidIn) -> dict:
    """Mark an issued invoice, by its id or number, as paid now. No amount changes, no payment method is kept and the
    till is not touched; a paid, cancelled or rectifying invoice is refused."""
    invoice = find_invoice(ctx, data.invoice_id, data.number, lock=True)
    if invoice.is_rectification or status_of(invoice) != Invoice.Status.ISSUED:
        raise Conflict(str(CANNOT_MARK_PAID), code="invoice.cannot_mark_paid")
    invoice.status = Invoice.Status.PAID
    invoice.paid_at = _now()
    invoice.save(update_fields=["status", "paid_at", "updated_at"])
    record_event(
        ctx,
        events.INVOICE_PAID,
        {
            "invoice_id": str(invoice.id),
            "number": invoice.number,
            "paid_at": invoice.paid_at.isoformat(),
        },
    )
    return _detail(ctx, invoice)
