"""The copy of the PDF an email of an invoice or a quote carried (INVOICE-F43), kept by ``services/email_copies.py``:
given only to whoever sees the emails of its document, and only from the store of the business that asks."""

import base64
import logging
from pathlib import PurePosixPath

from django.core.files.storage import storages
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound, OperationError
from live.operations import operation

from apps.invoice.models import InvoiceEmail
from apps.invoice.queries.pdf import CONTENT_TYPE, file_name
from apps.invoice.queries.quotes import find_quote
from apps.invoice.queries.rows import find_invoice
from apps.invoice.schemas.emails import EmailCopyIn, QuoteEmailCopyIn
from apps.invoice.schemas.pdf import EmailCopyOut
from base.files.store import STORE_ERRORS
from base.operations import hub_id
from base.storage import hub_prefix

logger = logging.getLogger(__name__)

#: Where the copies are kept under a hub's prefix: the folder ``uncounted_media`` declares (apps.py).
FOLDER = "invoice/sent/"
NOT_KEPT = _("A copy of the PDF was not kept.")
NO_COPY = _("That email has no copy of the PDF it carried.")
UNREADABLE = _("The sent PDF could not be downloaded. Try again.")


def _kept(email: InvoiceEmail) -> str:
    """The name of the copy ``email`` keeps, right in its folder; empty without one, and for a name anywhere else, which
    on a disk store could reach another business's files."""
    return email.copy_name if f"{PurePosixPath(email.copy_name).parent}/" == FOLDER else ""


def copy_state(email: InvoiceEmail) -> dict:
    """What a row of the list of emails says of its copy, in the active language."""
    return {"copied": bool(_kept(email)), "copy_error": str(NOT_KEPT) if email.copy_error else ""}


def _handed(ctx: OperationContext, document, email: InvoiceEmail | None) -> dict:
    """The copy ``email``, one of ``document``'s, keeps, as the file it was attached as."""
    with translation.override(ctx.language):
        name = _kept(email) if email is not None else ""
        if not name:
            raise NotFound(str(NO_COPY), code="invoice.email_copy_not_found")
        try:
            with storages["hub_files"].open(f"{hub_prefix(hub_id(ctx.scope))}/{name}", "rb") as kept:
                content = kept.read()
        except STORE_ERRORS as failure:
            logger.exception("invoice email %s: the copy of its PDF could not be read", email.id)
            raise OperationError(str(UNREADABLE), code="invoice.email_copy_unavailable", status=503) from failure
    return {
        "filename": file_name(document.number),
        "content_type": CONTENT_TYPE,
        "content_base64": base64.b64encode(content).decode("ascii"),
    }


@operation(
    "invoice.email.copy",
    kind="query",
    permission="invoice.view_invoice",
    input=EmailCopyIn,
    output=EmailCopyOut,
    expose_api=True,
    ai={
        # The file a customer got, with their name and tax ID, for a person to download: no automation runs it alone.
        "risk": "high",
        "asks": {
            "en": (
                "give me the PDF we emailed Carpintería Lema with FACT-2026-000045",
                "which file exactly did Nuria receive attached to our email?",
            ),
            "es": (
                "dame el PDF que le mandamos por correo a Carpintería Lema con la FACT-2026-000045",
                "el archivo exacto que recibió Nuria adjunto en su correo",
            ),
        },
        "description": "Writes the PDF file one email of an invoice carried, exactly as its customer got it, for the "
        "person to keep, even if the invoice's look changed since.",
    },
)
def email_copy(ctx: OperationContext, params: EmailCopyIn) -> dict:
    """Write the PDF file one email of an invoice carried, exactly as its customer got it, for the person to keep, even
    if the invoice's look changed since. invoice.invoice.pdf writes the invoice as it prints today."""
    invoice = find_invoice(ctx, params.invoice_id, params.number)
    return _handed(ctx, invoice, invoice.emails.filter(pk=params.email_id).first())


@operation(
    "invoice.quote_email.copy",
    kind="query",
    permission="invoice.view_quote",
    input=QuoteEmailCopyIn,
    output=EmailCopyOut,
    expose_api=True,
    ai={
        # The file a customer got, with their name, for a person to download: no automation runs it alone.
        "risk": "high",
        "asks": {
            "en": (
                "give me the PDF I sent Reformas Lema with estimate PRE-2026-000001",
                "the estimate file exactly as Reformas Lema got it by email",
            ),
            "es": (
                "dame el PDF que le mandé a Reformas Lema con el presupuesto PRE-2026-000001",
                "el PDF exacto del presupuesto que recibió por correo Reformas Lema",
            ),
        },
        "description": "Writes the PDF file one email of a quote carried, exactly as its customer got it, for the "
        "person to keep, even if the quote changed since.",
    },
)
def quote_email_copy(ctx: OperationContext, params: QuoteEmailCopyIn) -> dict:
    """Write the PDF file one email of a quote carried, exactly as its customer got it, for the person to keep, even if
    the quote changed since. invoice.quote.pdf writes the quote as it prints today."""
    quote = find_quote(params.quote_id, params.number)
    return _handed(ctx, quote, quote.emails.filter(pk=params.email_id).first())
