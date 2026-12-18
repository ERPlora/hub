"""A sale's receipt as every paper of it says it (SALE-F29): the receipt printer's and the PDF lay out this one document,
composed by ``paper.receipt`` from the sale, the business on paper, the footer of the settings, who charged, the code to
ask for the full invoice and VeriFactu's record, whose QR opens the paper."""

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict

from apps.sale import paper
from apps.sale.models.sales import FiscalStatus
from apps.sale.queries.letterhead import business_letterhead
from apps.sale.queries.paper_record import paper_record
from apps.sale.queries.people import cashier_name
from apps.sale.queries.receipt_codes import receipt_url
from apps.sale.queries.settings import current_settings
from apps.sale.schemas.sales import SaleOut

DOCUMENT_PENDING = _("Its fiscal document is still pending: open the sale to issue it.")


def receipt_paper(ctx: OperationContext, detail: SaleOut, *, duplicate: bool) -> tuple[str, dict, dict | None]:
    """The document type, the document and VeriFactu's record of ``detail``'s receipt, in the language of ``ctx``. A
    fiscal document still pending never goes on paper as if issued (409 ``sale.document_pending``), and a receipt whose
    record cannot be read never goes without its QR (409 ``sale.record_unreadable``)."""
    with translation.override(ctx.language):
        if detail.invoice_status == FiscalStatus.PENDING:
            raise Conflict(str(DOCUMENT_PENDING), code="sale.document_pending")
        record = paper_record(ctx, detail)
        kind, document = paper.receipt(
            detail,
            letterhead=business_letterhead(ctx, detail.invoice_id),
            footer=current_settings().receipt_footer,
            duplicate=duplicate,
            record=record,
        )
        document.update(paper.cashier(cashier_name(detail.created_by)))
        if detail.receipt_code:
            document.update(paper.claim(detail.receipt_code, receipt_url(ctx, detail.receipt_code)))
    return kind, document, record
