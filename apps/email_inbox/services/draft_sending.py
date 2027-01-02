"""Sending a draft with a few seconds to take it back (EMAIL_INBOX-F27), or at a time to come (F28 to F30): «Send»
leaves it on its way until ``send_at``, and the clock beside it schedules it for later. The screen asks for one on its
way to leave when its notice ends, and the person for a scheduled one with «Send now» (``send_now``); the worker's task
of every minute sends what is due (``send_due``). All of them lock the draft and turn it into an email of the sending
queue with the draft's id and key, so it leaves once whoever comes first; «Undo» or «Cancel the send» before that makes
it a draft again. A scheduled one that cannot leave at its time stays «Not sent», with why, for its author."""

import dataclasses
import datetime as dt
import logging

from django.db import IntegrityError
from django.db.models import QuerySet
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.ninja import field_message
from live.operations import atomic, operation
from pydantic import ValidationError

from apps.customer.queries.contact import masked_address, sees_contact
from apps.email_inbox import events
from apps.email_inbox.models import Account, Conversation, Draft, Message, OutgoingFile
from apps.email_inbox.models.drafts import ACTIVE, LATER
from apps.email_inbox.queries import access
from apps.email_inbox.queries.drafts import DUE, RECEIVE, answered_by_reply, draft_out, reachable_draft
from apps.email_inbox.schemas.drafts import (
    DraftEmailIn,
    DraftOut,
    DraftRefIn,
    DraftScheduleIn,
    DraftSendIn,
    DraftSentOut,
    DueIn,
    DueOut,
    HandedOut,
    LeftOut,
)
from apps.email_inbox.schemas.deliveries import DeliveryRefIn
from apps.email_inbox.schemas.sending import (
    MAX_ATTACHMENTS,
    NOT_AN_ADDRESS,
    NOT_AN_ADDRESS_ERROR,
    TO_MISSING,
    TOO_HEAVY,
)
from base.services.sessions import acting_hub_user

from .drafts import (
    ALREADY_SENT,
    ALREADY_SENT_CODE,
    REPLY_ON_ITS_WAY,
    REPLY_ON_ITS_WAY_CODE,
    gone,
    refuse_unless_current,
    refuse_unless_draft,
    refuse_unless_own,
    told,
)
from . import forwarding
from .sending import new_conversation, queue, refuse_stopped, reply_mail, stopped
from .storing import settle

logger = logging.getLogger(__name__)

#: How long «Undo» takes a sent draft back before it leaves; fixed, as Gmail's default.
UNDO = dt.timedelta(seconds=10)
#: How many drafts one pass of the worker sends per business.
DUE_BATCH = 50

NO_LONGER_REACHES = _("Whoever wrote it no longer has access to %(address)s.")
NOT_LEFT = _("This email could not leave: try sending it again.")
IN_THE_PAST = _("Pick a time from now on.")
REPLY_IN_PROGRESS_CODE = "email_inbox.reply_in_progress"
REPLY_IN_PROGRESS = _("There is another reply being written in this conversation: send it or throw it away first.")

def _addresses(entries: list[dict]) -> list[str]:
    return [entry["address"] for entry in entries]


def _said(ctx: OperationContext, error: dict) -> str:
    """What one refused field says; the address that is not one, masked to whoever does not see the customers' contact
    details (a reply's To, or a draft taken from somebody else, holds addresses they are not shown)."""
    if error["type"] == NOT_AN_ADDRESS_ERROR and not sees_contact(ctx):
        return str(NOT_AN_ADDRESS % {"address": masked_address(error["ctx"]["address"])})
    return field_message(error)


def _refusal(ctx: OperationContext, invalid: ValidationError) -> InvalidPayload:
    fields = {".".join(str(part) for part in error["loc"]) or "to": _said(ctx, error) for error in invalid.errors()}
    return InvalidPayload(next(iter(fields.values())), fields=fields)


def _as_email(ctx: OperationContext, draft: Draft) -> DraftEmailIn:
    """The email ``draft`` is, checked as any email before it goes; a refusal says every field that is wrong, Bcc too. A
    reply goes to whom its «To» says, so one with nobody there is refused as a new email is."""
    if not draft.to:
        raise InvalidPayload(str(TO_MISSING), fields={"to": str(TO_MISSING)})
    try:
        return DraftEmailIn(
            conversation_id=draft.conversation_id,
            account_id=None if draft.conversation_id else draft.account_id,
            to=_addresses(draft.to),
            cc=_addresses(draft.cc),
            bcc=_addresses(draft.bcc),
            subject=draft.subject,
            text=draft.text,
            send_key=draft.send_key,
        )
    except ValidationError as invalid:
        raise _refusal(ctx, invalid) from None


def _refuse_too_heavy(draft: Draft) -> None:
    """All the files ``draft`` carries, its own and those of the email it forwards, weigh 25 MB at most."""
    own = sum(draft.files.values_list("size", flat=True))
    if own + forwarding.weight(draft, draft.forward_files) > MAX_ATTACHMENTS:
        message = str(TOO_HEAVY % {"mb": MAX_ATTACHMENTS // (1024 * 1024)})
        raise InvalidPayload(message, fields={"attachments": message})


def _named(checked: list[str], entries: list[dict]) -> list[dict]:
    """The checked addresses with the names the draft kept for them."""
    return [{"address": address, "name": entry.get("name", "")} for address, entry in zip(checked, entries, strict=True)]


def _leave(ctx: OperationContext, draft: Draft) -> Message | None:
    """Turn ``draft`` into an email of the sending queue, its author's: a reply to the email it was started on (or the
    conversation's last) in its conversation, or a new email that starts its own. One on its way goes; a scheduled one
    is kept, handed, until its server answers (``record_delivery``). One whose key already left is dropped and sends
    nothing (``None``). Its quote is written in its author's language."""
    if Message.objects.filter(send_key=draft.send_key).exists():
        draft.delete()
        return None
    ctx = dataclasses.replace(ctx, language=draft.language or ctx.language)
    data = _as_email(ctx, draft)
    if draft.conversation is not None:
        conversation = access.conversation(ctx, draft.conversation_id, lock=True)
        mail = reply_mail(ctx, data, conversation, draft.answers or answered_by_reply(conversation))
    else:
        conversation = new_conversation(draft.account, data)
        mail = {"subject": data.subject, **forwarding.mail(ctx, draft)}
    if data.to:
        mail["to"] = _named(data.to, draft.to)
    mail.update(id=draft.pk, cc=_named(data.cc, draft.cc or []), bcc=_named(data.bcc, draft.bcc))
    message = queue(ctx, conversation, data, mail, draft.author)
    if draft.status in LATER:
        draft.status = Draft.Status.HANDED
        draft.save(update_fields=["status"])
    else:
        draft.delete()
    return message


def _why_not(draft: Draft) -> str:
    """Why ``draft`` cannot leave now: the email it forwards left the inbox, its author no longer reaches its account
    or the forwarded email's, or its account stopped; else empty."""
    if gone := forwarding.gone(draft):
        return gone
    for account in forwarding.accounts_needed(draft):
        if draft.author is None or not access.has_access(account, draft.author):
            return str(NO_LONGER_REACHES % {"address": account.address})
    return stopped(draft.account)


def _back(ctx: OperationContext, draft: Draft, reason: str = "") -> None:
    """``draft`` is a draft again: taken back, or back from its way with why it could not leave, for its author."""
    draft.status, draft.send_at, draft.error_message = Draft.Status.DRAFT, None, reason
    draft.version += 1
    draft.save(update_fields=["status", "send_at", "version", "error_message"])
    told(ctx, events.DRAFT_CANCELLED, draft)


def _failed(ctx: OperationContext, draft: Draft, reason: str) -> None:
    """``draft`` was scheduled and could not leave: «Not sent», with why, until its author sends it or moves it."""
    draft.status, draft.error_message = Draft.Status.FAILED, reason
    draft.version += 1
    draft.save(update_fields=["status", "version", "error_message"])
    told(ctx, events.DRAFT_FAILED, draft)


def _not_left(ctx: OperationContext, draft: Draft, reason: str) -> None:
    """What becomes of ``draft`` when the task cannot send it: one on its way is a draft again, a scheduled one fails."""
    if draft.status == Draft.Status.SCHEDULED:
        _failed(ctx, draft, reason)
    else:
        _back(ctx, draft, reason)


def _left(message: Message | None, reason: str = "") -> dict:
    conversation_id = message.conversation_id if message else None
    return {"left": message is not None, "message_id": message.pk if message else None, "conversation_id": conversation_id, "reason": reason}


def _locked_or_left(ctx: OperationContext, draft_id, *, own_out_of_reach: bool = False) -> Draft | Message:
    """The draft ``draft_id``, locked; once it left, its email (which took its id); out of reach, ``NotFound``. With
    ``own_out_of_reach``, also the person's own draft on an account they no longer reach, only to say why it stays."""
    draft = reachable_draft(ctx, draft_id, lock=True)
    if draft is not None:
        return draft
    left = Message.objects.filter(pk=draft_id, account__in=access.accounts_of(ctx)).first()
    if left is not None:
        return left
    person = acting_hub_user(ctx)
    if own_out_of_reach and person is not None:
        rows = Draft.objects.select_for_update(of=("self",)).select_related("account", "author")
        if (own := rows.filter(pk=draft_id, author=person).first()) is not None:
            return own
    raise gone()


@operation(
    "email_inbox.draft.send",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=DraftSendIn,
    output=DraftSentOut,
    not_for_models="system",
    confirm=Confirm(risk="high"),
)
def send_draft(ctx: OperationContext, data: DraftSendIn) -> dict:
    """Sends one of the caller's drafts with ten seconds to take it back: it leaves when they are over.

    It is checked as any email first, and a version changed since is refused. Within those seconds
    email_inbox.draft.cancel_send takes it back, and email_inbox.draft.send_now sends it at once.
    """
    draft = reachable_draft(ctx, data.id, lock=True)
    if draft is None:
        raise gone()
    refuse_unless_own(draft, acting_hub_user(ctx))
    refuse_unless_draft(draft)
    refuse_unless_current(draft, data.version)
    refuse_stopped(draft.account)
    _as_email(ctx, draft)
    _refuse_too_heavy(draft)
    draft.status, draft.send_at = Draft.Status.SENDING, timezone.now() + UNDO
    draft.version += 1
    draft.language, draft.error_message = ctx.language, ""
    draft.save(update_fields=["status", "send_at", "version", "language", "error_message"])
    told(ctx, events.DRAFT_SCHEDULED, draft, later=False)
    return {
        "id": draft.id,
        "conversation_id": draft.conversation_id,
        "account_id": draft.account_id,
        "send_at": draft.send_at,
        "seconds_left": UNDO.total_seconds(),
        "version": draft.version,
    }


@operation(
    "email_inbox.draft.cancel_send",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=DraftRefIn,
    output=DraftOut,
    not_for_models="system",
    confirm=Confirm(risk="high"),
)
def cancel_send(ctx: OperationContext, data: DraftRefIn) -> dict:
    """Takes back an email on its way or scheduled: it is a draft again, to change it or send it again.

    One that already left is refused. A scheduled reply stays scheduled while another reply of its conversation is
    being written or on its way.
    """
    found = _locked_or_left(ctx, data.id)
    if isinstance(found, Message):
        raise Conflict(str(ALREADY_SENT), code=ALREADY_SENT_CODE)
    refuse_unless_own(found, acting_hub_user(ctx))
    if found.status == Draft.Status.SENDING:
        _back(ctx, found)
    elif found.status in LATER:
        _unscheduled(ctx, found)
    return draft_out(ctx, found)


def _unscheduled(ctx: OperationContext, draft: Draft) -> None:
    """A scheduled reply comes back as a draft only where no other reply is being written or on its way: neither is
    stepped on, and it stays scheduled. One started at this very moment is stopped by the database's own rule."""
    present = Draft.objects.filter(conversation_id=draft.conversation_id, status__in=ACTIVE)
    status = present.values_list("status", flat=True).first() if draft.conversation_id else None
    if status == Draft.Status.SENDING:
        raise Conflict(str(REPLY_ON_ITS_WAY), code=REPLY_ON_ITS_WAY_CODE)
    in_progress = Conflict(str(REPLY_IN_PROGRESS), code=REPLY_IN_PROGRESS_CODE)
    if status is not None:
        raise in_progress
    try:
        with atomic():
            _back(ctx, draft)
    except IntegrityError:
        raise in_progress from None


@operation(
    "email_inbox.draft.send_now",
    kind="command",
    permission="email_inbox.reply",
    input=DraftSendIn,
    output=LeftOut,
    not_for_models="system",
    confirm=Confirm(risk="high"),
)
def send_now(ctx: OperationContext, data: DraftSendIn) -> dict:
    """Puts an email on its way, or a scheduled one, into the sending queue now, without waiting for its time.

    If it cannot leave, the answer says why: one on its way is a draft again, a scheduled one stays as it was. A send
    whose version is no longer the current one (taken back, sent again, scheduled or moved since) is left as it is.
    """
    found = _locked_or_left(ctx, data.id, own_out_of_reach=True)
    if isinstance(found, Message):
        return _left(found)
    refuse_unless_own(found, acting_hub_user(ctx))
    if found.status not in (Draft.Status.SENDING, *LATER) or found.version != data.version:
        return _left(None)
    if reason := _why_not(found):
        # A scheduled one the person asked for stays as it was; one on its way is a draft again.
        if found.status == Draft.Status.SENDING:
            _back(ctx, found, reason)
        return _left(None, reason)
    key = found.send_key
    return _left(_leave(ctx, found) or Message.objects.get(send_key=key))


# The worker's scheduled task.
@operation(
    "email_inbox.draft.send_due",
    kind="command",
    permission=RECEIVE,
    input=DueIn,
    output=DueOut,
)
def send_due(ctx: OperationContext, data: DueIn) -> dict:
    """Send, as this business, the drafts on their way and the scheduled ones whose time came and nobody else is
    sending, each in a savepoint of its own: one that cannot leave is a draft again (or, scheduled, «Not sent») with why,
    for its author, and the others still leave."""
    rows = Draft.objects.filter(status__in=DUE, send_at__lte=timezone.now())
    rows = rows.select_for_update(of=("self",), skip_locked=True).select_related("account", "conversation", "author")
    sent = 0
    for draft in list(rows.order_by("send_at", "id")[:DUE_BATCH]):
        # Why it did not leave is read by its author, in the language they sent it in.
        with translation.override(draft.language or None):
            try:
                with atomic():
                    sent += _send_one(ctx, draft)
            except Exception:
                logger.exception("email_inbox: the draft %s could not leave", draft.pk)
                with atomic():
                    _not_left(ctx, Draft.objects.select_related("account").get(pk=draft.pk), str(NOT_LEFT))
    return {"emails": sent}


def _send_one(ctx: OperationContext, draft: Draft) -> int:
    """How many emails ``draft`` hands to the sending queue: one, or none when it cannot leave or already left."""
    if reason := _why_not(draft):
        _not_left(ctx, draft, reason)
        return 0
    return 1 if _leave(ctx, draft) is not None else 0


# The delivery of every email runs it, as the system, once its server took it or did not.
@operation(
    "email_inbox.draft.record_delivery",
    kind="command",
    permission=RECEIVE,
    input=DeliveryRefIn,
    output=HandedOut,
)
def record_delivery(ctx: OperationContext, data: DeliveryRefIn) -> dict:
    """The scheduled draft the email ``data.id`` was, handed: it goes once the server took the email; if the server did
    not, the email never left and the draft is «Not sent» again. Nothing for any other email, but when the refusal
    stopped its account, the scheduled ones still waiting for that account's server are «Not sent» again as well."""
    message = Message.objects.select_related("account").filter(pk=data.id).first()
    if message is None:
        return {"back": False}
    failed, account = message.status == Message.Status.FAILED, message.account
    draft = _handed().filter(pk=data.id).first()
    if draft is not None and message.status == Message.Status.SENT:
        draft.delete()
    elif draft is not None and failed:
        _unsent(ctx, draft, message)
    if failed and stopped(account):
        _unsent_waiting(ctx, account)
    return {"back": draft is not None and failed}


def _handed() -> QuerySet[Draft]:
    return Draft.objects.select_for_update(of=("self",)).select_related("account").filter(status=Draft.Status.HANDED)


def _unsent_waiting(ctx: OperationContext, account: Account) -> None:
    """Nothing is handed to the server of an account that stopped: its scheduled emails still in the sending queue,
    which nobody is handing over, never left either."""
    for draft in _handed().filter(account=account).order_by("send_at", "id"):
        waiting = Message.objects.select_for_update(of=("self",), skip_locked=True)
        if (message := waiting.filter(pk=draft.pk, status=Message.Status.QUEUED).first()) is not None:
            _unsent(ctx, draft, message)


def _unsent(ctx: OperationContext, draft: Draft, message: Message) -> None:
    """``draft`` is «Not sent» again, with its files, why in its author's language (the account stopped taking its
    password, or what the server said) and the notice to them; its email goes and its conversation shows what it had
    (a new email's, empty, leaves the inbox)."""
    OutgoingFile.objects.filter(message=message).update(message=None, draft=draft)
    with translation.override(draft.language or None):
        _failed(ctx, draft, stopped(draft.account) or message.error_message)
    conversation = Conversation.objects.select_for_update().get(pk=message.conversation_id)
    message.delete()
    settle(ctx, conversation)


@operation(
    "email_inbox.draft.schedule",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=DraftScheduleIn,
    output=DraftOut,
    not_for_models="system",
    confirm=Confirm(risk="high"),
)
def schedule(ctx: OperationContext, data: DraftScheduleIn) -> dict:
    """Schedules a draft, a scheduled email or one not sent to leave at a time to come, checked first as any email.

    It no longer counts as its conversation's reply in progress; a version changed since is refused.
    """
    if data.send_at <= timezone.now():
        raise InvalidPayload(str(IN_THE_PAST), fields={"send_at": str(IN_THE_PAST)})
    found = _locked_or_left(ctx, data.id)
    if isinstance(found, Message):
        raise Conflict(str(ALREADY_SENT), code=ALREADY_SENT_CODE)
    refuse_unless_own(found, acting_hub_user(ctx))
    if found.status not in LATER:
        refuse_unless_draft(found)
    refuse_unless_current(found, data.version)
    refuse_stopped(found.account)
    _as_email(ctx, found)
    _refuse_too_heavy(found)
    found.status, found.send_at = Draft.Status.SCHEDULED, data.send_at
    found.version += 1
    found.language, found.error_message = ctx.language, ""
    found.save(update_fields=["status", "send_at", "version", "language", "error_message"])
    told(ctx, events.DRAFT_SCHEDULED, found, later=True)
    return draft_out(ctx, found)
