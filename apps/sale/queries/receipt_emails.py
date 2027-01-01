"""The emails of a sale's receipt (SALE-F45): their log, the address proposed and what one of them says. They say it with
the words of an invoice's email (``templates/invoice/email.txt``) and carry the receipt's PDF (``sale.sale.pdf``)."""

import base64
import datetime as dt
from dataclasses import replace
from uuid import UUID

from django.db.models import Min
from django.template.loader import render_to_string
from django.utils import translation
from django.utils.translation import pgettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.operations import INTERNAL, get, operation

from apps.invoice.queries.emails import QUEUED_AT_MOST, SENDING_AT_MOST, SUBJECT, Message
from apps.invoice.queries.emails import REASONS as INVOICE_REASONS
from apps.sale.models.receipt_emails import ReceiptEmail
from apps.sale.models.sales import Sale
from apps.sale.queries.letterhead import business_letterhead
from apps.sale.queries.paper_record import RECORD_UNREADABLE
from apps.sale.queries.receipt_paper import DOCUMENT_PENDING
from apps.sale.queries.sales import find_sale, visible_sale
from apps.sale.schemas.receipt_emails import ReceiptEmailListIn, ReceiptEmailListOut, ReceiptEmailResumeIn
from apps.sale.schemas.sales import SalePrintIn
from base import business_mail
from base.business import money_text, paper_date
from base.operations import business_name
from base.queries.catalog_images import business_language
from base.schemas.scheduler import PendingOut

#: Only the system context (``*``) holds it: no role declares it.
DELIVER = "sale.deliver_email"

UNAVAILABLE = "sale.email_unavailable"
NO_REPLY = "sale.email_no_reply"
UNCONFIRMED = "sale.email_unconfirmed"
#: Why an email was not sent, by the code its log keeps: an invoice's email says the same.
REASONS = {
    UNAVAILABLE: INVOICE_REASONS["invoice.email_unavailable"],
    "sale.email_refused": INVOICE_REASONS["invoice.email_refused"],
    "sale.email_not_a_member": INVOICE_REASONS["invoice.email_not_a_member"],
    UNCONFIRMED: INVOICE_REASONS["invoice.email_unconfirmed"],
    "sale.email_password_rejected": INVOICE_REASONS["invoice.email_password_rejected"],
    "sale.email_signed_out": INVOICE_REASONS["invoice.email_signed_out"],
    NO_REPLY: _(
        "The owner's account has no email to receive the customer's replies. Add one on erplora.com to send receipts."
    ),
    "sale.document_pending": DOCUMENT_PENDING,
    "sale.record_unreadable": RECORD_UNREADABLE,
    "invoice.pdf_unavailable": INVOICE_REASONS["invoice.pdf_unavailable"],
}


def reason_of(code: str) -> str:
    """Why an email was not sent, in the active language; empty when it did not fail."""
    return str(REASONS.get(code, REASONS[UNAVAILABLE])) if code else ""


def email_row(email: ReceiptEmail) -> dict:
    """A ``ReceiptEmailOut``."""
    return {
        "id": email.id,
        "to": email.to_address,
        "status": email.status,
        "requested_at": email.requested_at,
        "sent_at": email.sent_at,
        "reason": reason_of(email.error_code),
    }


def proposed_address(sale: Sale) -> str:
    """The email on the card of the sale's customer; empty without one, and once the card is deleted or erased."""
    card = sale.customer
    return card.email if card is not None and card.deleted_at is None else ""


def document_kind(sale: Sale) -> str:
    """What the sale's document is called, in the active language."""
    return pgettext("receipt", "Invoice") if sale.document_type == "invoice" else pgettext("receipt", "Receipt")


def receipt_message(ctx: OperationContext, sale_id: UUID, *, duplicate: bool) -> Message:
    """The email of a sale's receipt with its PDF, in the business's language. It prints the PDF: never inside a
    command."""
    ctx = replace(ctx, language=business_language(ctx))
    printed = get("sale.sale.pdf")(ctx, SalePrintIn(sale_id=sale_id, duplicate=duplicate))
    sale = find_sale(sale_id, None)
    with translation.override(ctx.language):
        said = {
            "document": document_kind(sale),
            "number": sale.invoice_number or sale.number,
            "customer": sale.customer_name,
            "facts": [(pgettext("receipt email", "Date"), paper_date(sale.created_at))],
            "amount_label": pgettext("receipt email", "Total"),
            "amount": money_text(sale.total, sale.currency, language=ctx.language),
            "business": business_name(ctx.scope) or business_letterhead(ctx, sale.invoice_id)["name"],
        }
        subject = str(SUBJECT) % {key: said[key] for key in ("document", "number", "business")}
        body = render_to_string("invoice/email.txt", said)
    content = base64.b64decode(printed.content_base64)
    return Message(subject=subject, body=body, filename=printed.filename, content=content)


@operation(
    "sale.email.list",
    kind="query",
    permission="sale.view_sale",
    input=ReceiptEmailListIn,
    output=ReceiptEmailListOut,
    expose_api=True,
)
def list_emails(ctx: OperationContext, params: ReceiptEmailListIn) -> dict:
    """The emails the receipt of one sale was sent in, the newest first: to which address, when and whether each left.
    One that did not leave says why; the email on the card of the sale's customer comes too."""
    sale = visible_sale(ctx, params.sale_id, params.sale)
    with translation.override(ctx.language):
        return {
            "customer_email": proposed_address(sale),
            "emails": [email_row(email) for email in sale.emails.all()],
            "senders": business_mail.sender_addresses(ctx),
            "recipients": business_mail.recipients(ctx),
        }


def _stuck_at(status: str, waits: dt.timedelta) -> dt.datetime | None:
    first = ReceiptEmail.objects.filter(status=status).aggregate(at=Min("status_at"))["at"]
    return None if first is None else first + waits


@operation(
    "sale.email.next_resume",
    kind="query",
    permission=DELIVER,
    input=ReceiptEmailResumeIn,
    output=PendingOut,
    # Not an assistant tool: the scheduler's ``pending`` of the task that resumes them.
    ai=INTERNAL,
)
def next_resume(ctx: OperationContext, data: ReceiptEmailResumeIn) -> dict:
    """When the first email nobody took, or one that stopped while it was sent, is due to be resumed
    (``sale.email.resume``); none when every email has ended, and then the worker leaves the business alone for it."""
    stuck = (
        _stuck_at(ReceiptEmail.Status.QUEUED, QUEUED_AT_MOST),
        _stuck_at(ReceiptEmail.Status.SENDING, SENDING_AT_MOST),
    )
    return {"at": min((at for at in stuck if at is not None), default=None)}
