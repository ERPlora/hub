"""The PDF of an invoice (INVOICE-F25): its A4 page printed as a file, for the person who downloads it and for whatever
sends it. A quote's prints the same way (``queries/quote_documents.py``)."""

import base64
import re
from collections.abc import Sequence

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import OperationError
from live.operations import operation
from live import pdf

from apps.invoice.models import Invoice
from apps.invoice.queries.documents import invoice_page
from apps.invoice.queries.rows import find_invoice
from apps.invoice.schemas.invoices import DocumentIn
from apps.invoice.schemas.pdf import InvoicePdfOut

CONTENT_TYPE = "application/pdf"
PDF_UNAVAILABLE = _("The PDF cannot be made right now. Try again later.")
#: What some computer refuses in a file's name.
_REFUSED = re.compile(r'[<>:"/\\|?*]+')


def printed(ctx: OperationContext, invoice: Invoice, *, duplicate: bool = False) -> bytes:
    """The PDF of ``invoice``'s A4, with its VeriFactu QR, in its own language or else in the language of ``ctx``."""
    return pdf_of(ctx, invoice_page(ctx, invoice, duplicate=duplicate))


def pdf_of(ctx: OperationContext, page: str, *, stylesheets: Sequence[str] = ()) -> bytes:
    """``page`` printed as a PDF, with the CSS of ``stylesheets``: an invoice's or a quote's A4, or a sale's receipt. A
    server that cannot print says so in the language of ``ctx``."""
    try:
        return pdf.render_pdf(page, stylesheets=stylesheets)
    except OSError as missing:
        # WeasyPrint's libraries are missing on this server (the image installs them).
        with translation.override(ctx.language):
            raise OperationError(str(PDF_UNAVAILABLE), code="invoice.pdf_unavailable", status=503) from missing


def file_name(number: str) -> str:
    """The file of a document numbered ``number``: an invoice, a quote or a sale's receipt, with a dash for what no
    file can be called."""
    return f"{_REFUSED.sub('-', number).strip('-. ')}.pdf"


@operation(
    "invoice.invoice.pdf",
    kind="query",
    permission="invoice.view_invoice",
    input=DocumentIn,
    output=InvoicePdfOut,
    expose_api=True,
    ai={
        # A file with the customer's name and tax ID for a person to download: no automation runs it alone.
        "risk": "high",
        "asks": {
            "en": (
                "give me FACT-2025-000317 as a PDF",
                "save the Carpintería Lema one as a PDF, I have to keep it",
            ),
            "es": (
                "dame el PDF de la FACT-2025-000317",
                "bájame en PDF la de Carpintería Lema, que la tengo que guardar",
            ),
        },
        "description": "Writes the PDF file of one invoice, for the person to keep: its A4 page with its VeriFactu QR. "
        "duplicate marks it as a copy.",
    },
)
def invoice_pdf(ctx: OperationContext, params: DocumentIn) -> dict:
    """Write the PDF file of one invoice, by its id or number, for the person to keep: its A4 page with its VeriFactu
    QR. duplicate marks it as a copy."""
    invoice = find_invoice(ctx, params.invoice_id, params.number)
    content = printed(ctx, invoice, duplicate=params.duplicate)
    return {
        "filename": file_name(invoice.number),
        "content_type": CONTENT_TYPE,
        "content_base64": base64.b64encode(content).decode("ascii"),
    }
