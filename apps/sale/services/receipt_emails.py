"""Emailing a sale's receipt (SALE-F45). The request is kept in a short transaction; the receipt's PDF is printed and the
mail server is asked after the COMMIT, in a thread of the process's own (``base.outbound``), with no transaction and no
lock; how it ended is kept in another short one. As ERPlora it goes only to one of the business's people, who forwards
it, with the replies to the business; from an address of the business's own (EMAIL_INBOX-F20), to any address, such as
the customer's. A mail server takes no key of ours, so one it may have taken is never sent again on its own."""

from uuid import UUID

from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, Scope, system_context
from live.errors import Conflict, InvalidPayload, OperationError
from live.operations import INTERNAL, get, operation
from live.outbox import record_event

from apps.invoice.services.emails import DEMO, EMAILS_PER_HOUR, HOUR, KEY_REUSED, sender_address
from apps.sale import events
from apps.sale.models.receipt_emails import ReceiptEmail
from apps.sale.models.sales import FiscalStatus, Sale
from apps.sale.queries.business import actor
from apps.sale.queries.receipt_emails import (
    DELIVER,
    NO_REPLY,
    QUEUED_AT_MOST,
    REASONS,
    SENDING_AT_MOST,
    UNAVAILABLE,
    UNCONFIRMED,
    email_row,
    receipt_message,
)
from apps.sale.queries.sales import visible_sale
from apps.sale.schemas.receipt_emails import (
    ForgetCustomerIn,
    ForgottenOut,
    ReceiptEmailClaimOut,
    ReceiptEmailOut,
    ReceiptEmailRecordIn,
    ReceiptEmailRecordOut,
    ReceiptEmailRefIn,
    ReceiptEmailResumeIn,
    ReceiptEmailResumeOut,
    SendReceiptEmailIn,
)
from base import business_mail, outbound, throttle
from base.operations import is_demo_hub

__all__ = ["EMAILS_PER_HOUR"]

#: How many one pass of the worker takes per business.
RESUME_BATCH = 50

TOO_MANY = _("This business has sent all the receipts it can send by email in an hour. Try again later.")
TOLD = {
    "requested": events.RECEIPT_EMAIL_REQUESTED,
    "sent": events.RECEIPT_EMAIL_SENT,
    "failed": events.RECEIPT_EMAIL_FAILED,
}


def _refuse_unless_it_may_send(ctx: OperationContext, sale: Sale, data: SendReceiptEmailIn) -> str:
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


def _count_one_more(ctx: OperationContext) -> None:
    if not throttle.allow(f"sale.email:{ctx.scope.key}", limit=EMAILS_PER_HOUR, window=HOUR):
        with translation.override(ctx.language):
            raise throttle.RateLimited(str(TOO_MANY))


def _said(ctx: OperationContext, email: ReceiptEmail) -> dict:
    with translation.override(ctx.language):
        return email_row(email)


def _tell(ctx: OperationContext, step: str, email: ReceiptEmail) -> None:
    payload = {"id": str(email.id), "sale_id": str(email.sale_id), "number": email.sale.number}
    record_event(ctx, TOLD[step], payload)


@operation(
    "sale.email.send",
    kind="command",
    permission="sale.view_sale",
    input=SendReceiptEmailIn,
    output=ReceiptEmailOut,
    expose_api=True,
    ai={
        "description": "Not an assistant tool: the button of the receipt's window, which follows how it ends. What "
        "leaves cannot be called back, and no automation sends it alone.",
        "risk": "high",
    },
)
def send_email(ctx: OperationContext, data: SendReceiptEmailIn) -> dict:
    sale = visible_sale(ctx, data.sale_id, data.sale)
    send_from = _refuse_unless_it_may_send(ctx, sale, data)
    wanted = {
        "sale": sale,
        "to_address": data.to,
        "duplicate": data.duplicate,
        "requested_by": actor(ctx),
        "send_from": send_from,
    }
    if data.attempt_key is None:
        email, created = ReceiptEmail.objects.create(**wanted), True
    else:
        email, created = ReceiptEmail.objects.get_or_create(attempt_key=data.attempt_key, defaults=wanted)
    if not created:
        if email.sale_id != sale.id:
            with translation.override(ctx.language):
                raise Conflict(str(KEY_REUSED), code="sale.email_key_reused")
        return _said(ctx, email)
    if not send_from:  # the business's own address does not spend ERPlora's mailbox
        _count_one_more(ctx)
    _tell(ctx, "requested", email)
    outbound.after_commit(deliver, ctx.scope, email.id)
    return _said(ctx, email)


# The delivery, outside any transaction


def deliver(scope: Scope, email_id: UUID) -> None:
    """Print the PDF of an email nobody took yet and hand it to the mail server; how it ended is always kept."""
    system = system_context(scope)
    claimed = get("sale.email.claim")(system, ReceiptEmailRefIn(id=email_id))
    if not claimed.claimed:
        return
    failure = UNAVAILABLE
    try:
        failure = _handed_over(system, email_id, claimed)
    finally:
        get("sale.email.record")(system, ReceiptEmailRecordIn(id=email_id, failure=failure))


def _handed_over(ctx: OperationContext, email_id: UUID, claimed: ReceiptEmailClaimOut) -> str:
    """Why it was not sent; empty once the mail server took it."""
    reply_to = "" if claimed.send_from else business_mail.reply_address(ctx.scope)
    if not reply_to and not claimed.send_from:
        return NO_REPLY
    try:
        message = receipt_message(ctx, claimed.sale_id, duplicate=claimed.duplicate)
    except OperationError as refused:
        return refused.code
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
        return f"sale.email_{failure.code}"
    return ""


@operation(
    "sale.email.claim",
    kind="command",
    permission=DELIVER,
    input=ReceiptEmailRefIn,
    output=ReceiptEmailClaimOut,
    # Not an assistant tool: each delivery takes its email, so that nobody else sends it.
    ai=INTERNAL,
)
def claim_email(ctx: OperationContext, data: ReceiptEmailRefIn) -> dict:
    email = (
        ReceiptEmail.objects.select_for_update(skip_locked=True)
        .filter(pk=data.id, status=ReceiptEmail.Status.QUEUED)
        .first()
    )
    if email is None:
        return {"claimed": False}
    email.status, email.status_at = ReceiptEmail.Status.SENDING, timezone.now()
    email.save(update_fields=["status", "status_at"])
    return {
        "claimed": True,
        "sale_id": email.sale_id,
        "to": email.to_address,
        "duplicate": email.duplicate,
        "send_from": email.send_from,
        "requested_by": email.requested_by,
    }


@operation(
    "sale.email.record",
    kind="command",
    permission=DELIVER,
    input=ReceiptEmailRecordIn,
    output=ReceiptEmailRecordOut,
    # Not an assistant tool: each delivery keeps how its email ended.
    ai=INTERNAL,
)
def record_email(ctx: OperationContext, data: ReceiptEmailRecordIn) -> dict:
    email = (
        ReceiptEmail.objects.select_for_update(of=("self",))
        .select_related("sale")
        .filter(pk=data.id, status=ReceiptEmail.Status.SENDING)
        .first()
    )
    if email is None:
        return {"status": None}
    _end(ctx, email, data.failure)
    return {"status": email.status}


def _end(ctx: OperationContext, email: ReceiptEmail, failure: str) -> None:
    now = timezone.now()
    email.status = ReceiptEmail.Status.FAILED if failure else ReceiptEmail.Status.SENT
    email.status_at, email.error_code = now, failure
    email.sent_at = None if failure else now
    email.save(update_fields=["status", "status_at", "error_code", "sent_at"])
    _tell(ctx, "failed" if failure else "sent", email)


@operation(
    "sale.email.resume",
    kind="command",
    permission=DELIVER,
    input=ReceiptEmailResumeIn,
    output=ReceiptEmailResumeOut,
    # Not an assistant tool: the worker's scheduled task.
    ai=INTERNAL,
)
def resume_emails(ctx: OperationContext, data: ReceiptEmailResumeIn) -> dict:
    """Hand over again the emails nobody took, and tell as not confirmed the ones that stopped while they were sent."""
    now = timezone.now()
    waiting = ReceiptEmail.objects.select_for_update(of=("self",), skip_locked=True).order_by("status_at", "id")
    lost = waiting.filter(status=ReceiptEmail.Status.QUEUED, status_at__lt=now - QUEUED_AT_MOST)
    lost = list(lost.values_list("id", flat=True)[:RESUME_BATCH])
    stopped = waiting.filter(status=ReceiptEmail.Status.SENDING, status_at__lt=now - SENDING_AT_MOST)
    stopped = list(stopped.select_related("sale")[:RESUME_BATCH])
    for email_id in lost:
        outbound.after_commit(deliver, ctx.scope, email_id)
    for email in stopped:
        _end(ctx, email, UNCONFIRMED)
    return {"resumed": len(lost), "unconfirmed": len(stopped)}


@operation(
    "sale.email.forget_customer",
    kind="command",
    permission=DELIVER,
    input=ForgetCustomerIn,
    output=ForgottenOut,
    # Not an assistant tool: the platform's reaction to customer.customer.erased (GDPR).
    ai=INTERNAL,
)
def forget_customer(ctx: OperationContext, data: ForgetCustomerIn) -> dict:
    """The emails of the receipts of a card whose personal data was erased lose the address they went to; the rest of
    their log stays."""
    addressed = ReceiptEmail.objects.filter(sale__customer_id=data.id).exclude(to_address="")
    return {"forgotten": addressed.update(to_address="")}
