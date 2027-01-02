"""Drafts (EMAIL_INBOX-F24, F25): what is written in the Hub is kept as its author leaves it, a few seconds after they
stop typing, and only a change is told; its author throws it away; anybody who may answer takes a reply's draft. A save
that starts from an older version, or that is not its author's, is refused: nothing is written over in silence."""

from django.db import IntegrityError
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, NotFound
from live.operations import atomic, operation
from live.outbox import record_event

from apps.email_inbox import composing, events
from apps.email_inbox.models import Draft, Message
from apps.email_inbox.models.drafts import ACTIVE, LATER
from apps.email_inbox.queries import access
from apps.email_inbox.queries.drafts import (
    DRAFT_GONE,
    DRAFT_GONE_CODE,
    answered_in,
    draft_out,
    is_without_author,
    reachable_draft,
    reply_recipient,
)
from apps.email_inbox.schemas.drafts import DraftOut, DraftRefIn, DraftSaveIn
from apps.email_inbox.schemas.sending import MAX_ATTACHMENTS, TOO_HEAVY, size_of
from base.queries.people import team_name
from base.services.sessions import acting_hub_user

from . import forwarding
from .sending import keep_files

DRAFT_CHANGED_CODE = "email_inbox.draft_changed"
DRAFT_CHANGED = _("This draft was changed in another tab or on another device.")
NOT_YOURS_CODE = "email_inbox.draft_not_yours"
NOT_YOURS = _("This draft is %(name)s's: take it to write in it.")
ON_ITS_WAY_CODE = "email_inbox.draft_on_its_way"
ON_ITS_WAY = _("This email is on its way: undo it to change it.")
ALREADY_SENT_CODE = "email_inbox.already_sent"
ALREADY_SENT = _("This email has already left.")
REPLY_ON_ITS_WAY_CODE = "email_inbox.reply_on_its_way"
REPLY_ON_ITS_WAY = _("A reply to this conversation is on its way: wait until it leaves or until it is undone.")
SCHEDULED_CODE = "email_inbox.draft_scheduled"
SCHEDULED = _("This email is scheduled: cancel its sending to change it.")


def told(ctx: OperationContext, name: str, draft: Draft, **extra) -> None:
    conversation_id = str(draft.conversation_id) if draft.conversation_id else None
    payload = {"id": str(draft.id), "conversation_id": conversation_id, "account_id": str(draft.account_id), **extra}
    record_event(ctx, name, payload)


def gone() -> NotFound:
    return NotFound(str(DRAFT_GONE), code=DRAFT_GONE_CODE)


def refuse_unless_own(draft: Draft, person) -> None:
    """Only its author changes a draft, sends it or throws it away; whoever else sees it is told whose it is."""
    if person is None or draft.author_id != person.pk:
        raise Conflict(str(NOT_YOURS % {"name": team_name(draft.author) or "?"}), code=NOT_YOURS_CODE)


def refuse_unless_draft(draft: Draft) -> None:
    if draft.status in LATER:
        raise Conflict(str(SCHEDULED), code=SCHEDULED_CODE)
    if draft.status != Draft.Status.DRAFT:
        raise Conflict(str(ON_ITS_WAY), code=ON_ITS_WAY_CODE)


def refuse_unless_current(draft: Draft, version: int) -> None:
    if draft.version != version:
        raise Conflict(str(DRAFT_CHANGED), code=DRAFT_CHANGED_CODE)


def _refuse_a_second_reply(conversation) -> None:
    """One reply at a time in a conversation: the one being written, or the one on its way, which «Undo» brings back.
    What is scheduled for later does not count."""
    present = Draft.objects.filter(conversation=conversation, status__in=ACTIVE).values_list("status", flat=True).first()
    if present == Draft.Status.SENDING:
        raise Conflict(str(REPLY_ON_ITS_WAY), code=REPLY_ON_ITS_WAY_CODE)
    if present is not None:
        raise Conflict(str(DRAFT_CHANGED), code=DRAFT_CHANGED_CODE)


def keep_written(ctx: OperationContext, conversation) -> None:
    """Before ``conversation`` leaves the Hub, what somebody wrote in it stays as a new email of its account: its
    recipients, its subject (a reply's, «Re:» of the conversation's, as it is sent), its text, its files, its state and
    its time. A scheduled one still leaves at its time."""
    for draft in Draft.objects.select_for_update().filter(conversation=conversation).order_by("id"):
        draft.subject = draft.subject or composing.reply_subject(conversation.subject)
        draft.conversation, draft.answers = None, None
        draft.version += 1
        draft.save(update_fields=["subject", "conversation", "answers", "version"])
        told(ctx, events.DRAFT_SAVED, draft)


def _addressed(draft: Draft, data: DraftSaveIn, *, answering: bool) -> None:
    """Whom a reply goes to: with ``to`` left out, whom the email it now answers asks (whoever does not see the addresses
    starts one as everybody else does); for a reply to all with ``cc`` left out, everyone else that email went to."""
    answered = draft.answers
    if data.reply_all is not None:
        draft.reply_all = data.reply_all
    if answering and data.to is None:
        draft.to = [reply_recipient(draft.conversation, answered)]
    if data.reply_all and data.cc is None and answered is not None:
        to = draft.to if data.to is None else [entry.model_dump() for entry in data.to]
        leaving = {draft.account.address.lower(), *(entry["address"].lower() for entry in to)}
        draft.cc = composing.reply_all_cc(answered.to, answered.cc, leaving=leaving)


def _new_reply(ctx: OperationContext, data: DraftSaveIn) -> Draft:
    """A reply's draft, answering the email it was started on, or the other side's last."""
    conversation = access.conversation(ctx, data.conversation_id)
    _refuse_a_second_reply(conversation)
    draft = Draft(account=conversation.account, conversation=conversation)
    draft.answers = answered_in(conversation, data.answers_id)
    _addressed(draft, data, answering=True)
    return draft


def _readdressed(draft: Draft, data: DraftSaveIn) -> bool:
    """A reply's later save may answer another email of its conversation, or turn to a reply to all; whether that
    changed whom it answers or whom it goes to."""
    if draft.conversation_id is None:
        return False
    answering = data.answers_id is not None and data.answers_id != draft.answers_id
    if answering:
        draft.answers = answered_in(draft.conversation, data.answers_id)
    before = (draft.to, draft.cc, draft.reply_all)
    _addressed(draft, data, answering=answering)
    return answering or (draft.to, draft.cc, draft.reply_all) != before


def _new(ctx: OperationContext, data: DraftSaveIn, person) -> Draft:
    """The draft a first save starts: a reply answering the email at the foot of its conversation, or a new email."""
    if data.version != 0:
        raise Conflict(str(DRAFT_GONE), code=DRAFT_GONE_CODE)
    if Message.objects.filter(send_key=data.send_key).exists():
        raise Conflict(str(ALREADY_SENT), code=ALREADY_SENT_CODE)
    if data.conversation_id is not None:
        draft = _new_reply(ctx, data)
    else:
        draft = Draft(account=access.account(ctx, data.account_id))
        if data.forward_of_id is not None:
            forwarding.start(ctx, draft, data.forward_of_id)
    draft.author, draft.send_key = person, data.send_key
    _apply(draft, data)
    try:
        with atomic():
            draft.save()
    except IntegrityError:
        # Another reply is being written in this conversation, or this key was just taken: the person sees it.
        raise Conflict(str(DRAFT_CHANGED), code=DRAFT_CHANGED_CODE) from None
    return draft


def _apply(draft: Draft, data: DraftSaveIn) -> bool:
    """Write what ``data`` says into ``draft``; whether anything changed."""
    said = {
        "to": draft.to if data.to is None else [entry.model_dump() for entry in data.to],
        "cc": draft.cc if data.cc is None else [entry.model_dump() for entry in data.cc],
        "bcc": draft.bcc if data.bcc is None else [entry.model_dump() for entry in data.bcc],
        "subject": data.subject if draft.conversation_id is None else draft.subject,
        "text": data.text,
    }
    changed = any(getattr(draft, field) != value for field, value in said.items())
    for field, value in said.items():
        setattr(draft, field, value)
    return changed


def _moved(ctx: OperationContext, draft: Draft, data: DraftSaveIn) -> bool:
    """A new email goes from the account the person chooses now, of those they reach; a reply stays its conversation's."""
    if draft.conversation_id is not None or data.account_id is None or data.account_id == draft.account_id:
        return False
    draft.account = access.account(ctx, data.account_id)
    draft.files.update(account=draft.account)
    return True


def _files(draft: Draft, data: DraftSaveIn, person, *, created: bool) -> bool:
    """Keep the files ``data`` keeps and adds, 25 MB at most together, and those of the forwarded email it keeps (all
    of them when the forward starts, whatever they weigh: the person takes some off, and the email is weighed whole
    when it is sent); whether any came or went."""
    current = {row.pk: row.size for row in draft.files.all()}
    kept = set(data.kept_files) & current.keys()
    forwarded = draft.forward_files if created else forwarding.still_forwarded(draft, data.kept_files)
    weight = sum(current[pk] for pk in kept) + sum(size_of(file.data) for file in data.attachments)
    if weight > MAX_ATTACHMENTS:
        message = str(TOO_HEAVY % {"mb": MAX_ATTACHMENTS // (1024 * 1024)})
        raise InvalidPayload(message, fields={"attachments": message})
    gone_ids = current.keys() - kept
    draft.files.filter(pk__in=gone_ids).delete()
    keep_files(draft.account, data.attachments, person, draft=draft)
    dropped = forwarded != draft.forward_files
    draft.forward_files = forwarded
    return bool(gone_ids or data.attachments or dropped)


def _existing(ctx: OperationContext, data: DraftSaveIn, person) -> Draft | None:
    found = Draft.objects.select_for_update(of=("self",)).filter(send_key=data.send_key).first()
    if found is None:
        return None
    draft = reachable_draft(ctx, found.pk)
    if draft is None:
        raise gone()
    refuse_unless_own(draft, person)
    refuse_unless_draft(draft)
    refuse_unless_current(draft, data.version)
    return draft


@operation(
    "email_inbox.draft.save",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=DraftSaveIn,
    output=DraftOut,
    not_for_models="system",
    confirm=Confirm(risk="high"),
)
def save_draft(ctx: OperationContext, data: DraftSaveIn) -> dict:
    """Saves a draft as it is written: a reply in a conversation or a new email, also a forward, with its files.

    The first save of a send_key creates it; each later one starts from the version it read, and one changed since is
    refused instead of written over. Only its author changes it, and only while it is a draft.
    """
    person = acting_hub_user(ctx)
    draft = _existing(ctx, data, person)
    created = draft is None
    if created:
        draft = _new(ctx, data, person)
    readdressed = not created and _readdressed(draft, data)
    changed = readdressed | _moved(ctx, draft, data) | _apply(draft, data) | _files(draft, data, person, created=created)
    if created or changed:
        if not created:
            draft.version += 1
        draft.saved_at, draft.error_message = timezone.now(), ""
        draft.save()
        told(ctx, events.DRAFT_CREATED if created else events.DRAFT_SAVED, draft)
    return draft_out(ctx, draft)


@operation(
    "email_inbox.draft.discard",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=DraftRefIn,
    output=DraftRefIn,
    not_for_models="system",
    confirm=Confirm(risk="high"),
)
def discard_draft(ctx: OperationContext, data: DraftRefIn) -> dict:
    """Throws away one of the caller's drafts for good.

    One on its way or scheduled is refused until it is taken back.
    """
    draft = reachable_draft(ctx, data.id, lock=True)
    if draft is None:
        raise gone()
    refuse_unless_own(draft, acting_hub_user(ctx))
    refuse_unless_draft(draft)
    told(ctx, events.DRAFT_DISCARDED, draft)
    draft.delete()
    return {"id": data.id}


@operation(
    "email_inbox.draft.take",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="email_inbox.reply",
    input=DraftRefIn,
    output=DraftOut,
    not_for_models="system",
    confirm=Confirm(risk="high"),
)
def take_draft(ctx: OperationContext, data: DraftRefIn) -> dict:
    """Takes a draft over for the caller: somebody else's reply being written, or a scheduled email left without its
    author.

    A scheduled email whose author is gone or no longer reaches its account keeps its state and its time.
    """
    draft = reachable_draft(ctx, data.id, lock=True)
    if draft is None:
        raise gone()
    if not is_without_author(draft):
        if draft.conversation_id is None:
            raise gone()
        refuse_unless_draft(draft)
    person = acting_hub_user(ctx)
    if person is not None and draft.author_id != person.pk:
        draft.author = person
        draft.version += 1
        draft.saved_at = timezone.now()
        draft.save(update_fields=["author", "version", "saved_at"])
        told(ctx, events.DRAFT_TAKEN, draft)
    return draft_out(ctx, draft)
