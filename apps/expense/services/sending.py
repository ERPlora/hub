"""Emailing the accountant the listing of each period's expenses (EXPENSE-F18).

The scheduled task makes one email per recipient in a short transaction; each is delivered after the COMMIT, in a
thread of the process's own (``base.outbound``), with no transaction and no lock: the listing comes out of the list's
own download (``base.list.export``) in the business's language and the mail server takes it with the replies to the
owner, or, from an address of the business's own (EMAIL_INBOX-F20), that address's server. How it ended is kept in
another short transaction. A mail server takes no key of ours, so an email it may have taken is never sent again on its
own.
"""

import base64
import json
from dataclasses import replace
from uuid import UUID

from babel.dates import format_skeleton
from django.utils import timezone, translation
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.context import OperationContext, Scope, system_context
from live.errors import OperationError
from live.operations import get, operation
from live.outbox import record_event

from apps.expense.events import PERIOD_EMAIL_FAILED, PERIOD_EMAIL_SENT
from apps.expense.models import Category, PeriodEmail
from apps.expense.queries.expenses import SYSTEM
from apps.expense.queries.sending import (
    QUEUED_AT_MOST,
    SENDING_AT_MOST,
    current_settings,
    due_period,
)
from apps.expense.schemas import NothingIn
from apps.expense.schemas.settings import (
    PeriodEmailClaimOut,
    PeriodEmailRecordIn,
    PeriodEmailRecordOut,
    PeriodEmailRefIn,
    SendDueOut,
)
from base import business_mail, outbound
from base import operations as platform
from base.business import babel_locale
from base.queries.catalog_images import business_language

#: The emails picked up in one run, at most.
RESUME_BATCH = 50
NO_REPLY, NOT_BUILT = PeriodEmail.Failure.NO_REPLY, PeriodEmail.Failure.NOT_BUILT
UNCONFIRMED, UNAVAILABLE = PeriodEmail.Failure.UNCONFIRMED, PeriodEmail.Failure.UNAVAILABLE

TITLE = _("Expenses %(period)s")
SUBJECT = _("Expenses %(period)s · %(business)s")
BODY = _(
    "Hello,\n\nAttached is the listing of the confirmed expenses of %(business)s for %(period)s.\n\n"
    "Replies to this email go to %(business)s."
)
#: The columns of the listing: (field of a row of expense.expense.list, its header).
COLUMNS = (
    ("registry_number", _("Register")),
    ("issue_date", _("Issue date")),
    ("supplier_name", _("Supplier")),
    ("supplier_tax_id", _("Tax ID")),
    ("number", _("Number")),
    ("base", _("Base")),
    ("vat", _("VAT")),
    ("total", _("Total")),
    ("category", _("Category")),
    ("paid", _("Payment")),
    ("due_date", _("Due date")),
)
PAID = {"true": pgettext_lazy("expense payment", "Paid"), "false": pgettext_lazy("expense payment", "Pending")}


@operation(
    "expense.period_email.send_due",
    kind="command",
    permission=SYSTEM,
    input=NothingIn,
    output=SendDueOut,
    ai={"description": "System only (the worker's scheduled task): makes the emails of the period due to the accountant "
        "and picks up the ones left half-way.", "risk": "normal"},
)
def send_due(ctx: OperationContext, data: NothingIn) -> dict:
    now = timezone.now()
    settings = current_settings()
    due = due_period(settings, now)
    queued = 0
    if due is not None and due.at <= now:
        for address in settings.send_to:
            email, created = PeriodEmail.objects.get_or_create(
                period_from=due.period_from, period_to=due.period_to, to_address=address
            )
            if created:
                outbound.after_commit(deliver, ctx.scope, email.id)
                queued += 1
    waiting = PeriodEmail.objects.select_for_update(skip_locked=True).order_by("status_at", "id")
    lost = waiting.filter(status=PeriodEmail.Status.QUEUED, status_at__lt=now - QUEUED_AT_MOST)
    lost = list(lost.values_list("id", flat=True)[:RESUME_BATCH])
    stopped = list(waiting.filter(status=PeriodEmail.Status.SENDING, status_at__lt=now - SENDING_AT_MOST)[:RESUME_BATCH])
    for email_id in lost:
        outbound.after_commit(deliver, ctx.scope, email_id)
    for email in stopped:
        _end(ctx, email, UNCONFIRMED)
    return {"queued": queued, "resumed": len(lost), "unconfirmed": len(stopped)}


@operation(
    "expense.period_email.claim",
    kind="command",
    permission=SYSTEM,
    input=PeriodEmailRefIn,
    output=PeriodEmailClaimOut,
    ai={"description": "System only: takes an email to the accountant that waits to go, so that nobody else sends it.",
        "risk": "normal"},
)
def claim(ctx: OperationContext, data: PeriodEmailRefIn) -> dict:
    email = (
        PeriodEmail.objects.select_for_update(skip_locked=True)
        .filter(pk=data.id, status=PeriodEmail.Status.QUEUED)
        .first()
    )
    if email is None:
        return {"claimed": False}
    email.status, email.status_at = PeriodEmail.Status.SENDING, timezone.now()
    email.save(update_fields=["status", "status_at"])
    settings = current_settings()
    return {
        "claimed": True,
        "to": email.to_address,
        "period_from": email.period_from,
        "period_to": email.period_to,
        "send_from": settings.send_from,
        "send_from_by": settings.send_from_by,
    }


@operation(
    "expense.period_email.record",
    kind="command",
    permission=SYSTEM,
    input=PeriodEmailRecordIn,
    output=PeriodEmailRecordOut,
    ai={"description": "System only: keeps how an email to the accountant ended, sent or why not.", "risk": "normal"},
)
def record(ctx: OperationContext, data: PeriodEmailRecordIn) -> dict:
    email = PeriodEmail.objects.select_for_update().filter(pk=data.id, status=PeriodEmail.Status.SENDING).first()
    if email is None:
        return {"status": None}
    _end(ctx, email, data.failure)
    return {"status": email.status}


def _end(ctx: OperationContext, email: PeriodEmail, failure: str) -> None:
    now = timezone.now()
    email.status = PeriodEmail.Status.FAILED if failure else PeriodEmail.Status.SENT
    email.status_at, email.failure, email.sent_at = now, failure, None if failure else now
    email.save(update_fields=["status", "status_at", "failure", "sent_at"])
    told = {"id": str(email.id), "failure": failure} if failure else {"id": str(email.id)}
    record_event(ctx, PERIOD_EMAIL_FAILED if failure else PERIOD_EMAIL_SENT, told)


# ── The delivery, outside any transaction ───────────────────────────────────────────────────────────────────────────


def deliver(scope: Scope, email_id: UUID) -> None:
    """Make the listing of an email nobody took yet and hand it to the mail server; how it ended is always kept."""
    system = system_context(scope)
    claimed = get("expense.period_email.claim")(system, PeriodEmailRefIn(id=email_id))
    if not claimed.claimed:
        return
    failure = UNAVAILABLE
    try:
        failure = _handed_over(system, email_id, claimed)
    finally:
        get("expense.period_email.record")(system, PeriodEmailRecordIn(id=email_id, failure=failure))


def _handed_over(ctx: OperationContext, email_id: UUID, claimed: PeriodEmailClaimOut) -> str:
    """Why the email did not go, or nothing once the mail server took it."""
    reply_to = "" if claimed.send_from else business_mail.reply_address(ctx.scope)
    if not reply_to and not claimed.send_from:
        return NO_REPLY
    ctx = replace(ctx, language=business_language(ctx))
    with translation.override(ctx.language):
        words = {"period": _period_name(claimed, ctx.language), "business": platform.business_name(ctx.scope)}
        try:
            listing = platform.call(ctx, "base.list.export", _listing(claimed, words))
        except OperationError:
            return NOT_BUILT
        letter = business_mail.Letter(
            to=claimed.to,
            reply_to=reply_to,
            subject=gettext(SUBJECT) % words,
            body=gettext(BODY) % words,
            key=email_id,
            filename=listing.filename,
            content=base64.b64decode(listing.content_base64),
            content_type=listing.content_type,
        )
    outbound.release()  # the mail server is waited for with no connection held
    try:
        if claimed.send_from:
            business_mail.send_from(ctx.scope, claimed.send_from, letter, claimed.send_from_by)
        else:
            business_mail.send(ctx.scope, letter)
    except business_mail.NotSent as failure:
        return failure.code
    return ""


def _period_name(claimed: PeriodEmailClaimOut, language: str) -> str:
    """«November 2026» or «4th quarter 2026», as the business's language writes them."""
    months = (claimed.period_to.year - claimed.period_from.year) * 12 + claimed.period_to.month - claimed.period_from.month
    skeleton = "yQQQQ" if months else "yMMMM"
    return format_skeleton(skeleton, claimed.period_from, locale=babel_locale(language))


def _listing(claimed: PeriodEmailClaimOut, words: dict) -> dict:
    """The download of the list of the period's confirmed expenses, by issue date, as an Excel."""
    params = {
        "status": "confirmed",
        "date_from": claimed.period_from.isoformat(),
        "date_to": claimed.period_to.isoformat(),
        "sort": "issue_date",
        "dir": "asc",
    }
    options = {"category": {value: str(label) for value, label in Category.choices}, "paid": {k: str(v) for k, v in PAID.items()}}
    columns = [{"key": key, "label": str(label), "options": options.get(key, {})} for key, label in COLUMNS]
    return {
        "operation": "expense.expense.list",
        "params": json.dumps(params),
        "format": "xlsx",
        "title": gettext(TITLE) % words,
        "columns": json.dumps(columns),
    }

