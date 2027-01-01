"""Emailing a sale's receipt (SALE-F45). The request is kept in a short transaction; the receipt's PDF is printed and the
mail server is asked after the COMMIT, in a thread of the process's own (``base.outbound``), with no transaction and no
lock; how it ended is kept in another short one. As ERPlora it goes only to one of the business's people, who forwards
it, with the replies to the business; from an address of the business's own (EMAIL_INBOX-F20), to any address, such as
the customer's. A mail server takes no key of ours, so one it may have taken is never sent again on its own."""

from uuid import UUID

from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, Scope, system_context
from live.errors import Conflict, OperationError
from live.operations import INTERNAL, get, operation
from live.outbox import record_event

from apps.invoice.services.emails import EMAILS_PER_HOUR, HOUR, KEY_REUSED
from apps.sale import events
from apps.sale.models.receipt_emails import ReceiptEmail
from apps.sale.queries.business import actor
from apps.sale.queries.receipt_email_check import CHECK, sent_from
from apps.sale.queries.receipt_emails import (
    DELIVER,
    NO_REPLY,
    QUEUED_AT_MOST,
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

__all__ = ["EMAILS_PER_HOUR"]

#: How many one pass of the worker takes per business.
RESUME_BATCH = 50

TOO_MANY = _("This business has sent all the receipts it can send by email in an hour. Try again later.")
TOLD = {
    "requested": events.RECEIPT_EMAIL_REQUESTED,
    "sent": events.RECEIPT_EMAIL_SENT,
    "failed": events.RECEIPT_EMAIL_FAILED,
}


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
        "description": "Emails the receipt or the invoice of one sale, as a PDF, to one address. From ERPlora's address it "
        "goes only to one of the business's people, who forwards it to the customer (sale.email.list names them); from an "
        "address of the business's own, to any, such as the customer's. It leaves in a moment, really and "
        "once per call: sale.email.list says whether it left. The sale does not change.",
        # What leaves cannot be called back, and no automation sends it alone.
        "risk": "high",
        "check": ("sale.sale.get", CHECK),
        "asks": {
            "en": (
                "I want the receipt of the last sale by email",
                "email the ticket of sale 20261014-0007 to Pablo so he forwards it",
            ),
            "es": (
                "mándame por correo el tique de la última venta",
                "envía a Pablo por correo el tique de la venta 20261014-0007 para que lo reenvíe",
            ),
        },
        "preview": {"operation": CHECK, "fields": ["document", "customer", "total"]},
    },
)
def send_email(ctx: OperationContext, data: SendReceiptEmailIn) -> dict:
    """Emails a sale's receipt or invoice as a PDF, the original or a copy, to one address.

    From ERPlora's address it goes only to one of the business's people, who forwards it; from one of the business's
    own, to anybody. It leaves in a moment and cannot be called back: sale.email.list tells whether it left. The same
    attempt_key on a retry never sends twice."""
    sale = visible_sale(ctx, data.sale_id, data.sale)
    send_from = sent_from(ctx, sale, data)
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
    reply_to = business_mail.reply_to(ctx.scope, claimed.send_from)
    if reply_to is None:
        return NO_REPLY
    try:
        message = receipt_message(ctx, claimed.sale_id, duplicate=claimed.duplicate)
    except OperationError as refused:
        return refused.code
    outbound.release()  # the mail server is waited for with no connection held
    try:
        business_mail.deliver(ctx.scope, message.letter(claimed.to, reply_to, email_id), claimed.send_from, claimed.requested_by)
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
