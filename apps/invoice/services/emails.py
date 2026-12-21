"""Emailing an invoice (INVOICE-F26) or a quote (INVOICE-F34). The request is kept in a short transaction; its PDF is
printed and the mail server is asked after the COMMIT, in a thread of the process's own (``base.outbound``), with no transaction and no lock, and
what it took is kept as the email's copy (INVOICE-F43); how it ended is kept in another short one. A mail server takes
no key of ours, so one it may have taken is never sent again on its own."""

from uuid import UUID

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, Scope, system_context
from live.errors import Conflict, InvalidPayload, OperationError
from live.operations import get, operation
from live.outbox import record_event

from apps.invoice import events
from apps.invoice.models import InvoiceEmail
from apps.invoice.queries.emails import (
    DELIVER,
    NO_REPLY,
    QUEUED_AT_MOST,
    REASONS,
    SENDING_AT_MOST,
    UNAVAILABLE,
    email_row,
    message_of,
    proposed_address,
    quote_message_of,
)
from apps.invoice.queries.quotes import find_quote
from apps.invoice.queries.rows import find_invoice
from apps.invoice.schemas.emails import (
    EmailClaimOut,
    EmailRecordIn,
    EmailRecordOut,
    EmailRefIn,
    EmailRequestIn,
    EmailResumeIn,
    EmailResumeOut,
    InvoiceEmailOut,
    SendEmailIn,
    SendQuoteEmailIn,
)
from apps.invoice.services import email_copies
from apps.invoice.services.quotes import mark_draft_sent
from apps.invoice.services.writes import _now, actor
from base import business_mail, outbound, throttle
from base.operations import is_demo_hub
from base.permissions import is_a_person

#: How many one pass of the worker takes per business.
RESUME_BATCH = 50
#: Every business shares the platform's mailbox and its hourly quota: one may not use it up for the rest.
EMAILS_PER_HOUR = 50
HOUR = 3600

ADDRESS_MISSING = _("Enter the email to send it to.")
QUOTE_ADDRESS_MISSING = _("Enter the email to send the quote to.")
DEMO = _("A demo does not send emails.")
KEY_REUSED = _("That request key already belongs to another email.")
NOT_A_SENDER = _("You cannot send from that address.")
TOO_MANY = _("This business has sent all the emails it can send in an hour. Try again later.")


def _refuse_unless_it_may_send(ctx: OperationContext, send_from: str | None) -> str:
    """The business's own address it leaves from (empty: ERPlora's), once it may leave from there."""
    with translation.override(ctx.language):
        if is_demo_hub(ctx.scope):
            raise Conflict(str(DEMO), code="invoice.email_demo")
        if send_from:
            return sender_address(ctx, send_from, "invoice")
        if not business_mail.reply_address(ctx.scope):
            raise Conflict(str(REASONS[NO_REPLY]), code=NO_REPLY)
    return ""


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


def _count_one_more(ctx: OperationContext) -> None:
    if not throttle.allow(f"invoice.email:{ctx.scope.key}", limit=EMAILS_PER_HOUR, window=HOUR):
        with translation.override(ctx.language):
            raise throttle.RateLimited(str(TOO_MANY))


def _address(ctx: OperationContext, data: EmailRequestIn, document, field: str, send_from: str) -> str:
    """Where it goes: from the business's own address, to anyone, the customer's card by default; from ERPlora's, only
    to one of the business's people, whoever sends it by default."""
    to = data.to or (proposed_address(document) if send_from else _own_address(ctx))
    with translation.override(ctx.language):
        if not to:
            missing = ADDRESS_MISSING if field == "invoice" else QUOTE_ADDRESS_MISSING
            raise InvalidPayload(str(missing), fields={"to": str(missing)})
        if not send_from and not business_mail.is_member(ctx.scope, to):
            refused = str(business_mail.NOT_ONE_OF_US)
            raise InvalidPayload(refused, fields={"to": refused})
    return to


def _own_address(ctx: OperationContext) -> str:
    return (ctx.actor.email or "") if is_a_person(ctx.actor) else ""


def _said(ctx: OperationContext, email: InvoiceEmail) -> dict:
    with translation.override(ctx.language):
        return email_row(email)


#: The event of each step of an email: an invoice's, a quote's.
INVOICE_TOLD = {"requested": events.EMAIL_REQUESTED, "sent": events.EMAIL_SENT, "failed": events.EMAIL_FAILED}
QUOTE_TOLD = {
    "requested": events.QUOTE_EMAIL_REQUESTED,
    "sent": events.QUOTE_EMAIL_SENT,
    "failed": events.QUOTE_EMAIL_FAILED,
}


def _tell(ctx: OperationContext, step: str, email: InvoiceEmail) -> None:
    if email.quote_id is not None:
        payload = {"id": str(email.id), "quote_id": str(email.quote_id), "number": email.quote.number}
        record_event(ctx, QUOTE_TOLD[step], payload)
    else:
        payload = {"id": str(email.id), "invoice_id": str(email.invoice_id), "number": email.invoice.number}
        record_event(ctx, INVOICE_TOLD[step], payload)


def _queue(ctx: OperationContext, data: EmailRequestIn, **document) -> dict:
    """Keep the request of the email of ``document`` (``invoice=`` or ``quote=``) and deliver it after the COMMIT."""
    [(field, owner)] = document.items()
    send_from = _refuse_unless_it_may_send(ctx, data.send_from)
    wanted = {
        "to_address": _address(ctx, data, owner, field, send_from),
        "requested_by": actor(ctx),
        "send_from": send_from,
        field: owner,
    }
    if data.attempt_key is None:
        email, created = InvoiceEmail.objects.create(**wanted), True
    else:
        email, created = InvoiceEmail.objects.get_or_create(attempt_key=data.attempt_key, defaults=wanted)
    if not created:
        if getattr(email, f"{field}_id") != owner.id:
            with translation.override(ctx.language):
                raise Conflict(str(KEY_REUSED), code="invoice.email_key_reused")
        return _said(ctx, email)
    if not send_from:  # the business's own address does not spend ERPlora's mailbox
        _count_one_more(ctx)
    _tell(ctx, "requested", email)
    outbound.after_commit(deliver, ctx.scope, email.id)
    return _said(ctx, email)


@operation(
    "invoice.email.send",
    kind="command",
    permission="invoice.add_invoice",
    input=SendEmailIn,
    output=InvoiceEmailOut,
    expose_api=True,
    ai={
        "check": "invoice.invoice.find",
        "asks": {
            "en": (
                "email Carpintería Lema theirs",
                "drop it into Carpintería Lema's inbox",
            ),
            "es": (
                "mándame por correo la factura de Carpintería Lema",
                "envíale a Nuria por correo la factura de Carpintería Lema",
            ),
        },
        "description": "Emails one invoice, with its PDF. From ERPlora's address it goes only to one of the business's "
        "people, who forwards it to the customer: to the recipient given (invoice.email.list names them), or else to "
        "whoever asks. From an address of the business's own it goes to the address given, or else to the one on the "
        "customer's card. It leaves in a moment, really and once per call: invoice.email.list says whether "
        "it left. The invoice does not change.",
        # What leaves cannot be called back, and no automation sends it alone.
        "risk": "high",
        "preview": {"operation": "invoice.email.list", "fields": ["customer_email"]},
    },
)
def send_email(ctx: OperationContext, data: SendEmailIn) -> dict:
    return _queue(ctx, data, invoice=find_invoice(ctx, data.invoice_id, data.number))


@operation(
    "invoice.quote_email.send",
    kind="command",
    permission="invoice.add_quote",
    input=SendQuoteEmailIn,
    output=InvoiceEmailOut,
    expose_api=True,
    ai={
        "check": "invoice.quote.find",
        "asks": {
            "en": (
                "email me quote PRE-2026-000001 of Reformas Lema",
                "put the Reformas Lema estimate in their inbox",
            ),
            "es": (
                "mándame por correo el presupuesto PRE-2026-000001 de Reformas Lema",
                "envíale a Nuria el presupuesto de Reformas Lema por correo",
            ),
        },
        "description": "Emails one quote, with its PDF. From ERPlora's address it goes only to one of the business's "
        "people, who forwards it to the customer: to the recipient given (invoice.quote_email.list names them), or "
        "else to whoever asks. From an address of the business's own it goes to the email given, or else to the one "
        "on the customer's card. It leaves in a moment, really and once per call: invoice.quote_email.list "
        "says whether it left. A draft quote becomes pending, as sent; any other quote does not change.",
        # What leaves cannot be called back, and no automation sends it alone.
        "risk": "high",
        "preview": {"operation": "invoice.quote_email.list", "fields": ["customer_email"]},
    },
)
def send_quote_email(ctx: OperationContext, data: SendQuoteEmailIn) -> dict:
    quote = find_quote(data.quote_id, data.number, lock=True)
    asked = _queue(ctx, data, quote=quote)
    mark_draft_sent(ctx, quote)
    return asked


# ── The delivery, outside any transaction ───────────────────────────────────────────────────────


def deliver(scope: Scope, email_id: UUID) -> None:
    """Print the PDF of an email nobody took yet and hand it to the mail server; how it ended is always kept."""
    system = system_context(scope)
    claimed = get("invoice.email.claim")(system, EmailRefIn(id=email_id))
    if not claimed.claimed:
        return
    ended = {"failure": UNAVAILABLE}
    try:
        ended = _handed_over(system, email_id, claimed)
    finally:
        get("invoice.email.record")(system, EmailRecordIn(id=email_id, **ended))


def _handed_over(ctx: OperationContext, email_id: UUID, claimed: EmailClaimOut) -> dict:
    """How it ended, as ``invoice.email.record`` takes it: why it was not sent or, once the mail server took it, its copy."""
    reply_to = "" if claimed.send_from else business_mail.reply_address(ctx.scope)
    if not reply_to and not claimed.send_from:
        return {"failure": NO_REPLY}
    try:
        message = quote_message_of(ctx, claimed.quote_id) if claimed.quote_id else message_of(ctx, claimed.invoice_id)
    except OperationError as refused:
        return {"failure": refused.code}
    letter = business_mail.Letter(
        to=claimed.to,
        reply_to=reply_to,
        subject=message.subject,
        body=message.body,
        key=email_id,
        filename=message.filename,
        content=message.content,
        content_type=message.content_type,
    )
    outbound.release()  # the mail server is waited for with no connection held
    try:
        if claimed.send_from:
            business_mail.send_from(ctx.scope, claimed.send_from, letter, claimed.requested_by)
        else:
            business_mail.send(ctx.scope, letter)
    except business_mail.NotSent as failure:
        return {"failure": f"invoice.email_{failure.code}"}
    return email_copies.keep(ctx.scope, email_id, letter.content)


@operation(
    "invoice.email.claim",
    kind="command",
    permission=DELIVER,
    input=EmailRefIn,
    output=EmailClaimOut,
    ai={
        "description": "System only: takes an email that waits to leave, so that nobody else sends it.",
        "risk": "normal",
    },
)
def claim_email(ctx: OperationContext, data: EmailRefIn) -> dict:
    email = (
        InvoiceEmail.objects.select_for_update(skip_locked=True)
        .filter(pk=data.id, status=InvoiceEmail.Status.QUEUED)
        .first()
    )
    if email is None:
        return {"claimed": False}
    email.status, email.status_at = InvoiceEmail.Status.SENDING, _now()
    email.save(update_fields=["status", "status_at"])
    return {
        "claimed": True,
        "invoice_id": email.invoice_id,
        "quote_id": email.quote_id,
        "to": email.to_address,
        "send_from": email.send_from,
        "requested_by": email.requested_by,
    }


@operation(
    "invoice.email.record",
    kind="command",
    permission=DELIVER,
    input=EmailRecordIn,
    output=EmailRecordOut,
    ai={
        "description": "System only: keeps how an email ended, sent or why not.",
        "risk": "normal",
    },
)
def record_email(ctx: OperationContext, data: EmailRecordIn) -> dict:
    email = (
        InvoiceEmail.objects.select_for_update(of=("self",))
        .select_related("invoice", "quote")
        .filter(pk=data.id, status=InvoiceEmail.Status.SENDING)
        .first()
    )
    if email is None:
        return {"status": None}
    email.copy_name, email.copy_error = data.copy_name, data.copy_error
    _end(ctx, email, data.failure)
    return {"status": email.status}


def _end(ctx: OperationContext, email: InvoiceEmail, failure: str) -> None:
    now = _now()
    email.status = InvoiceEmail.Status.FAILED if failure else InvoiceEmail.Status.SENT
    email.status_at, email.error_code = now, failure
    email.sent_at = None if failure else now
    email.save(update_fields=["status", "status_at", "error_code", "sent_at", "copy_name", "copy_error"])
    _tell(ctx, "failed" if failure else "sent", email)


@operation(
    "invoice.email.resume",
    kind="command",
    permission=DELIVER,
    input=EmailResumeIn,
    output=EmailResumeOut,
    ai={
        "description": "System only (the worker's scheduled task): hands over again the emails nobody took, and tells as "
        "not confirmed the ones that stopped while they were sent.",
        "risk": "normal",
    },
)
def resume_emails(ctx: OperationContext, data: EmailResumeIn) -> dict:
    now = _now()
    waiting = InvoiceEmail.objects.select_for_update(of=("self",), skip_locked=True).order_by("status_at", "id")
    lost = waiting.filter(status=InvoiceEmail.Status.QUEUED, status_at__lt=now - QUEUED_AT_MOST)
    lost = list(lost.values_list("id", flat=True)[:RESUME_BATCH])
    stopped = waiting.filter(status=InvoiceEmail.Status.SENDING, status_at__lt=now - SENDING_AT_MOST)
    stopped = list(stopped.select_related("invoice", "quote")[:RESUME_BATCH])
    for email_id in lost:
        outbound.after_commit(deliver, ctx.scope, email_id)
    for email in stopped:
        _end(ctx, email, "invoice.email_unconfirmed")
    return {"resumed": len(lost), "unconfirmed": len(stopped)}
