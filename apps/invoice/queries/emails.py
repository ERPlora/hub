"""The emails of an invoice (INVOICE-F26) and of a quote (INVOICE-F34): their log, the address proposed and what one of
them says. Both say it with the same words (``templates/invoice/email.txt``)."""

import datetime as dt
from dataclasses import dataclass, replace
from uuid import UUID

from django.template.loader import render_to_string
from django.utils import translation
from django.utils.translation import gettext, pgettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import operation

from apps.invoice.models import Invoice, InvoiceEmail
from apps.invoice.queries.documents import RECORD_UNREADABLE, document_title, payment_facts, short_date
from apps.invoice.queries.email_copies import copy_state
from apps.invoice.queries.pdf import CONTENT_TYPE, PDF_UNAVAILABLE, file_name, printed
from apps.invoice.queries.platform_reading import source_of
from apps.invoice.queries.quote_documents import DOC_QUOTE, issuer_name, printed_quote, quote_facts
from apps.invoice.queries.quotes import find_quote
from apps.invoice.queries.rows import find_invoice
from apps.invoice.schemas.emails import EmailListIn, EmailListOut, QuoteEmailListIn
from base import business_mail
from base.business import money_text
from base.operations import business_name
from base.queries.catalog_images import business_language

SUBJECT = _("%(document)s %(number)s from %(business)s")
#: The paper the till handed over was the original.
COPIES = (Invoice.Source.SALE, Invoice.Source.REFUND, Invoice.Source.VOID)

#: Only the system context (``*``) holds it: no role declares it.
DELIVER = "invoice.deliver_email"
#: How long one may wait for its delivery before the worker hands it over again.
QUEUED_AT_MOST = dt.timedelta(minutes=2)
#: How long one may be on its way before it is told as not confirmed; past what printing and the mail server take.
SENDING_AT_MOST = dt.timedelta(minutes=10)

DEMO = _("A demo does not send emails.")
NOT_A_SENDER = _("You cannot send from that address.")
UNAVAILABLE = "invoice.email_unavailable"
NO_REPLY = "invoice.email_no_reply"
#: Why an email was not sent, by the code its log keeps.
REASONS = {
    UNAVAILABLE: _("The email could not be sent right now. Try again in a few minutes."),
    "invoice.email_refused": _("That address does not accept the email. Check it and send it again."),
    "invoice.email_unconfirmed": _(
        "We could not confirm that the email was sent. Ask the customer before sending it again."
    ),
    "invoice.email_not_a_member": _(
        "That address is no longer anyone's of the business. Choose another person and send it again."
    ),
    NO_REPLY: _(
        "The owner's account has no email to receive the customer's replies. Add one on erplora.com to send invoices."
    ),
    "invoice.email_password_rejected": _(
        "The address it was to be sent from no longer accepts its password. Correct it in the email inbox's "
        "Settings and send it again."
    ),
    "invoice.email_signed_out": _(
        "The address it was to be sent from lost its permission at Microsoft. Sign in with Microsoft again in the "
        "email inbox's Settings and send it again."
    ),
    "invoice.pdf_unavailable": PDF_UNAVAILABLE,
    "invoice.record_unreadable": RECORD_UNREADABLE,
}


@dataclass(frozen=True)
class Message:
    """What one email of an invoice or a quote says, with the PDF it carries."""

    subject: str
    body: str
    filename: str
    content: bytes
    content_type: str = CONTENT_TYPE

    def letter(self, to: str, reply_to: str, key: UUID) -> business_mail.Letter:
        return business_mail.Letter(
            to=to,
            reply_to=reply_to,
            subject=self.subject,
            body=self.body,
            key=key,
            filename=self.filename,
            content=self.content,
            content_type=self.content_type,
        )


def reason_of(code: str) -> str:
    """Why an email was not sent, in the active language; empty when it did not fail."""
    return str(REASONS.get(code, REASONS[UNAVAILABLE])) if code else ""


def email_row(email: InvoiceEmail) -> dict:
    """An ``InvoiceEmailOut``."""
    return {
        "id": email.id,
        "to": email.to_address,
        "status": email.status,
        "requested_at": email.requested_at,
        "sent_at": email.sent_at,
        "reason": reason_of(email.error_code),
        **copy_state(email),
    }


def proposed_address(document) -> str:
    """The email on the card of an invoice's or a quote's customer; empty without one, and once the card is deleted or
    erased."""
    card = document.customer
    return card.email if card is not None and card.deleted_at is None else ""


def _message(said: dict, document, content: bytes) -> Message:
    """The email that says ``said`` (``document``, ``number``, ``customer``, ``facts``, ``amount_label``, ``amount`` and
    ``business``) of ``document``, with its PDF, in the active language."""
    subject = str(SUBJECT) % {"document": said["document"], "number": said["number"], "business": said["business"]}
    body = render_to_string("invoice/email.txt", said)
    return Message(subject=subject, body=body, filename=file_name(document.number), content=content)


def message_of(ctx: OperationContext, invoice_id) -> Message:
    """The email of an invoice, in its language or else the business's. It prints its PDF: never inside a command."""
    ctx = replace(ctx, language=business_language(ctx))
    invoice = find_invoice(ctx, invoice_id, None)
    content = printed(ctx, invoice, duplicate=source_of(invoice) in COPIES)
    language = invoice.language or ctx.language
    with translation.override(language):
        payable = invoice.withholding_rate is not None
        said = {
            "document": document_title(invoice),
            "number": invoice.number,
            "customer": invoice.customer_name,
            "facts": [(gettext("Date"), short_date(invoice.issue_date)), *payment_facts(invoice)],
            "amount_label": pgettext("invoice", "Amount due") if payable else pgettext("invoice email", "Total"),
            "amount": money_text(
                invoice.payable_amount if payable else invoice.total_amount, invoice.currency, language=language
            ),
            "business": business_name(ctx.scope) or invoice.issuer_name,
        }
        return _message(said, invoice, content)


def quote_message_of(ctx: OperationContext, quote_id) -> Message:
    """The email of a quote, in the business's language. It prints its PDF: never inside a command."""
    ctx = replace(ctx, language=business_language(ctx))
    quote = find_quote(quote_id, None)
    content = printed_quote(ctx, quote)
    with translation.override(ctx.language):
        said = {
            "document": gettext(DOC_QUOTE),
            "number": quote.number,
            "customer": quote.customer_name,
            "facts": quote_facts(quote),
            "amount_label": pgettext("invoice email", "Total"),
            "amount": money_text(quote.total_amount, quote.currency, language=ctx.language),
            "business": business_name(ctx.scope) or issuer_name(ctx),
        }
        return _message(said, quote, content)


def sender_address(ctx: OperationContext, send_from: str, app: str) -> str:
    """``send_from`` as the business's mail knows it, when ``ctx`` may send from it now (EMAIL_INBOX-F20); the code of
    why not starts with ``app``, the words are an invoice's. Called in the reader's language."""
    sender = business_mail.sender_of(ctx, send_from)
    if sender is None:
        raise InvalidPayload(str(NOT_A_SENDER), fields={"send_from": str(NOT_A_SENDER)})
    if sender.refusal:
        said = REASONS[f"invoice.email_{sender.refusal}"]
        raise Conflict(str(said), code=f"{app}.email_{sender.refusal}")
    return sender.address


@operation(
    "invoice.email.list",
    kind="query",
    permission="invoice.view_invoice",
    input=EmailListIn,
    output=EmailListOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "has Carpintería Lema been emailed theirs?",
                "did what we mailed Nuria bounce back?",
            ),
            "es": (
                "¿le llegó a Carpintería Lema la factura que le mandamos por correo?",
                "¿ha fallado el correo de Nuria?",
            ),
        },
        "description": "The emails one invoice was sent in, the newest first: to which address, when, whether each left "
        "and, if not, why; the email on its customer's card; and whom it may go to from ERPlora's address.",
    },
)
def list_emails(ctx: OperationContext, params: EmailListIn) -> dict:
    """List the emails one invoice was sent in, newest first: to which address, when, whether each left and, if not,
    why. It also gives the email on the customer's card and whom it may go to from ERPlora's address."""
    invoice = find_invoice(ctx, params.invoice_id, params.number)
    with translation.override(ctx.language):
        return {
            "customer_email": proposed_address(invoice),
            "emails": [email_row(email) for email in invoice.emails.all()],
            "senders": business_mail.sender_addresses(ctx),
            "recipients": business_mail.recipients(ctx),
        }


@operation(
    "invoice.quote_email.list",
    kind="query",
    permission="invoice.view_quote",
    input=QuoteEmailListIn,
    output=EmailListOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "did quote PRE-2026-000001 reach Reformas Lema?",
                "did the Reformas Lema estimate bounce?",
            ),
            "es": (
                "¿le llegó a Reformas Lema el presupuesto PRE-2026-000001?",
                "¿ya le mandamos por correo el presupuesto a Reformas Lema?",
            ),
        },
        "description": "The emails a quote was sent in, newest on top: to which address, when, whether the mail "
        "server took each one and, if not, why; the email on its customer's card; and whom it may go to from ERPlora's "
        "address.",
    },
)
def list_quote_emails(ctx: OperationContext, params: QuoteEmailListIn) -> dict:
    """List the emails one quote was sent in, newest first: to which address, when, whether the mail server took each
    one and, if not, why. It also gives the email on the customer's card and whom it may go to from ERPlora's address.
    """
    quote = find_quote(params.quote_id, params.number)
    with translation.override(ctx.language):
        return {
            "customer_email": proposed_address(quote),
            "emails": [email_row(email) for email in quote.emails.all()],
            "senders": business_mail.sender_addresses(ctx),
            "recipients": business_mail.recipients(ctx),
        }
