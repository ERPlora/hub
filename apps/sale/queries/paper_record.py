"""VeriFactu's record of a sale's fiscal document, whose QR its paper carries (VERIFACTU-F19). VeriFactu is no
``requires`` of Sales: it is read by the name of its operation. The receipt printer's paper and the one a device prints
read it alike, so neither ever goes out without its QR."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import AppInactive, Conflict, OperationError
from live.operations import UnknownOperation, get

from apps.sale.schemas.sales import SaleOut

FISCAL_RECORD = "verifactu.record.by_invoice"
RECORD_UNREADABLE = _("Its VeriFactu record could not be read, and its paper never prints without its QR.")


def paper_record(ctx: OperationContext, sale: SaleOut) -> dict | None:
    """The record of ``sale``'s fiscal document, read for ``ctx``: none without a document, without VeriFactu or before
    VeriFactu sealed it (the paper goes without a QR). A record that cannot be read is 409 ``sale.record_unreadable``:
    the paper is not printed at all."""
    if sale.invoice_id is None:
        return None
    try:
        op = get(FISCAL_RECORD)
    except UnknownOperation:
        return None
    try:
        found = op(ctx, op.input.model_validate({"invoice_id": str(sale.invoice_id)}))
    except AppInactive:
        return None
    except OperationError as refused:
        raise Conflict(str(RECORD_UNREADABLE), code="sale.record_unreadable") from refused
    return found.record.model_dump() if found.record else None
