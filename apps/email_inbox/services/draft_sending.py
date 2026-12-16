"""Sending a draft with a few seconds to take it back (EMAIL_INBOX-F27): «Send» leaves it on its way until ``send_at``;
the screen asks for it to leave when its notice ends (``send_now``), and the worker's task of every minute sends what
the screen did not (``send_due``). Both lock the draft and turn it into an email of the sending queue with the draft's
id and key, so it leaves once whoever comes first; «Undo» before that makes it a draft again."""

import datetime as dt

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.ninja import field_message
from live.operations import INTERNAL, operation
from pydantic import ValidationError

from apps.email_inbox import events
from apps.email_inbox.models import Account, Draft, Message
from apps.email_inbox.queries import access
from apps.email_inbox.queries.drafts import RECEIVE, answered_by_reply, draft_out, reachable_draft
from apps.email_inbox.schemas.drafts import DraftOut, DraftRefIn, DraftSendIn, DraftSentOut, DueIn, DueOut
from apps.email_inbox.schemas.sending import SendIn, SentOut
from base.services.sessions import acting_hub_user

from .drafts import (
    ALREADY_SENT,
    ALREADY_SENT_CODE,
    gone,
    refuse_unless_current,
    refuse_unless_draft,
    refuse_unless_own,
    told,
)
from .sending import new_conversation, queue, refuse_stopped, reply_mail, sent_out

#: How long «Undo» takes a sent draft back before it leaves; fixed, as Gmail's default.
UNDO = dt.timedelta(seconds=10)
#: How many drafts one pass of the worker sends per business.
DUE_BATCH = 50

TAKEN_BACK_CODE = "email_inbox.draft_taken_back"
TAKEN_BACK = _("This email was taken back: it did not leave.")
REPLY_IN_PROGRESS_CODE = "email_inbox.reply_in_progress"
REPLY_IN_PROGRESS = _("Another reply is being written in this conversation: send it or throw it away first.")

NOT_A_TOOL = {
    "description": "Not an assistant tool: the person sends what the inbox's composer holds, never the assistant.",
    "risk": "high",
}


def _addresses(entries: list[dict]) -> list[str]:
    return [entry["address"] for entry in entries]


def _as_email(draft: Draft) -> SendIn:
    """The email ``draft`` is, checked as any email before it goes; a refusal says which field."""
    try:
        return SendIn(
            conversation_id=draft.conversation_id,
            account_id=None if draft.conversation_id else draft.account_id,
            to=_addresses(draft.to),
            cc=_addresses(draft.cc),
            subject=draft.subject,
            text=draft.text,
            send_key=draft.send_key,
        )
    except ValidationError as invalid:
        fields = {".".join(str(part) for part in error["loc"]) or "to": field_message(error) for error in invalid.errors()}
        raise InvalidPayload(next(iter(fields.values())), fields=fields) from None


def _named(checked: list[str], entries: list[dict]) -> list[dict]:
    """The checked addresses with the names the draft kept for them."""
    return [{"address": address, "name": entry.get("name", "")} for address, entry in zip(checked, entries, strict=True)]


def _leave(ctx: OperationContext, draft: Draft) -> Message:
    """Turn ``draft`` into an email of the sending queue, its author's, and drop it: a reply to the email it was started
    on (or the conversation's last) in its conversation, or a new email that starts its own."""
    data = _as_email(draft)
    if draft.conversation is not None:
        conversation = access.conversation(ctx, draft.conversation_id, lock=True)
        mail = reply_mail(ctx, data, conversation, draft.answers or answered_by_reply(conversation))
    else:
        conversation = new_conversation(draft.account, data)
        mail = {"subject": data.subject}
    if data.to:
        mail["to"] = _named(data.to, draft.to)
    mail.update(id=draft.pk, cc=_named(data.cc, draft.cc))
    message = queue(ctx, conversation, data, mail, draft.author)
    draft.delete()
    return message


def _may_leave(draft: Draft) -> bool:
    """Whether ``draft`` may leave now: its author still reaches its account, and the account still talks to its
    servers."""
    account = draft.account
    return (
        draft.author is not None
        and account.status != Account.Status.PASSWORD_REJECTED
        and access.has_access(account, draft.author)
    )


def _back(ctx: OperationContext, draft: Draft) -> None:
    """``draft`` is a draft again: taken back, or back from its way because it could not leave."""
    draft.status, draft.send_at = Draft.Status.DRAFT, None
    draft.version += 1
    draft.save(update_fields=["status", "send_at", "version"])
    told(ctx, events.DRAFT_CANCELLED, draft)


def _locked_or_left(ctx: OperationContext, draft_id) -> Draft | Message:
    """The draft ``draft_id``, locked; once it left, its email (which took its id); out of reach, ``NotFound``."""
    draft = reachable_draft(ctx, draft_id, lock=True)
    if draft is not None:
        return draft
    left = Message.objects.filter(pk=draft_id, account__in=access.accounts_of(ctx)).first()
    if left is None:
        raise gone()
    return left


@operation(
    "email_inbox.draft.send",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=DraftSendIn,
    output=DraftSentOut,
    ai=NOT_A_TOOL,
)
def send_draft(ctx: OperationContext, data: DraftSendIn) -> dict:
    draft = reachable_draft(ctx, data.id, lock=True)
    if draft is None:
        raise gone()
    refuse_unless_own(draft, acting_hub_user(ctx))
    refuse_unless_draft(draft)
    refuse_unless_current(draft, data.version)
    refuse_stopped(draft.account)
    _as_email(draft)
    draft.status, draft.send_at = Draft.Status.SENDING, timezone.now() + UNDO
    draft.version += 1
    draft.save(update_fields=["status", "send_at", "version"])
    told(ctx, events.DRAFT_SCHEDULED, draft)
    return {"id": draft.id, "conversation_id": draft.conversation_id, "account_id": draft.account_id, "send_at": draft.send_at}


@operation(
    "email_inbox.draft.cancel_send",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=DraftRefIn,
    output=DraftOut,
    ai=NOT_A_TOOL,
)
def cancel_send(ctx: OperationContext, data: DraftRefIn) -> dict:
    found = _locked_or_left(ctx, data.id)
    if isinstance(found, Message):
        raise Conflict(str(ALREADY_SENT), code=ALREADY_SENT_CODE)
    refuse_unless_own(found, acting_hub_user(ctx))
    if found.status == Draft.Status.SENDING:
        writing = Draft.objects.filter(conversation_id=found.conversation_id, status=Draft.Status.DRAFT)
        if found.conversation_id is not None and writing.exists():
            raise Conflict(str(REPLY_IN_PROGRESS), code=REPLY_IN_PROGRESS_CODE)
        _back(ctx, found)
    return draft_out(ctx, found)


@operation(
    "email_inbox.draft.send_now",
    kind="command",
    # Its database, and the server only after the COMMIT: a cut before it runs it again, and nothing has left yet.
    repeatable=True,
    permission="email_inbox.reply",
    input=DraftRefIn,
    output=SentOut,
    ai=NOT_A_TOOL,
)
def send_now(ctx: OperationContext, data: DraftRefIn) -> dict:
    found = _locked_or_left(ctx, data.id)
    if isinstance(found, Message):
        return sent_out(found)
    refuse_unless_own(found, acting_hub_user(ctx))
    if found.status != Draft.Status.SENDING:
        raise Conflict(str(TAKEN_BACK), code=TAKEN_BACK_CODE)
    refuse_stopped(found.account)
    return sent_out(_leave(ctx, found))


# Not an assistant tool: the worker's scheduled task.
@operation(
    "email_inbox.draft.send_due",
    kind="command",
    permission=RECEIVE,
    input=DueIn,
    output=DueOut,
    ai=INTERNAL,
)
def send_due(ctx: OperationContext, data: DueIn) -> dict:
    """Send, as this business, the drafts on their way whose time came and nobody else is sending; one that cannot
    leave (its author no longer reaches its account, or the account stopped) is a draft again."""
    rows = Draft.objects.filter(status=Draft.Status.SENDING, send_at__lte=timezone.now())
    rows = rows.select_for_update(of=("self",), skip_locked=True).select_related("account", "conversation", "author")
    sent = 0
    for draft in rows.order_by("send_at", "id")[:DUE_BATCH]:
        if _may_leave(draft):
            _leave(ctx, draft)
            sent += 1
        else:
            _back(ctx, draft)
    return {"emails": sent}
