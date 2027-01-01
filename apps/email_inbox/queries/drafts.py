"""The drafts as the inbox reads them: the person's own in «Drafts» and what they scheduled in «Scheduled», the reply
being written in a conversation with what is scheduled there, one draft by its id, and when the next one on its way or
scheduled leaves.

A reply's draft is seen by whoever reaches its conversation's account; a new email's, by its author alone. What is out
of reach is answered as if it did not exist. The list of conversations marks whose reply each one has (``conversations``).
"""

from uuid import UUID

from django.db.models import Exists, Min, OuterRef, Q, QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.email_inbox import composing
from apps.email_inbox.models import AccountAccess, Conversation, Draft, Message
from apps.email_inbox.models.drafts import ACTIVE, LATER
from apps.email_inbox.queries import access
from apps.customer.queries.contact import sees_contact
from apps.email_inbox.queries.conversations import actor_id, contact_shown, page, refuse_addresses
from apps.email_inbox.queries.messages import answered_ids, message_out
from apps.email_inbox.schemas.drafts import (
    DraftListIn,
    DraftOut,
    DraftPage,
    DraftRefIn,
    DueIn,
    ForConversationIn,
    ForConversationOut,
)
from base.queries.people import team_name_at, with_shown_names
from base.schemas.scheduler import PendingOut
from base.text_search import contains_text

#: Only the system context (``*``) holds it: the worker's task that sends what is due.
RECEIVE = "email_inbox.receive"

DRAFT_GONE_CODE = "email_inbox.draft_gone"
DRAFT_GONE = _("This draft is no longer here: it was sent or thrown away.")

#: How long the start of a draft's text is in «Drafts».
_PREVIEW = 160
#: What the worker's task sends once its time comes: a draft on its way, or a scheduled one.
DUE = (Draft.Status.SENDING, Draft.Status.SCHEDULED)


def answered_by_reply(conversation: Conversation) -> Message | None:
    """The email a reply in ``conversation`` answers unless it says another: the other side's last, else its last."""
    rows = conversation.messages.order_by("-sent_at", "-id")
    return rows.filter(direction=Message.Direction.INBOUND).first() or rows.first()


def reply_recipient(conversation: Conversation, answered: Message | None) -> dict:
    """Who a reply goes to unless it says otherwise: whom ``answered`` asks for, if it is the other side's; else the
    conversation's other side."""
    if answered is not None and answered.direction == Message.Direction.INBOUND:
        name, address = composing.answer_to(answered.reply_to, answered.from_address, answered.from_name)
    else:
        name, address = conversation.contact_name, conversation.contact_address
    return {"address": address, "name": name}


def without_author() -> Q:
    """A scheduled email, or one not sent, whose author is gone or no longer reaches its account: whoever reaches the
    account may take it, or it would be stuck."""
    reaches = AccountAccess.objects.filter(account_id=OuterRef("account_id"), person_id=OuterRef("author_id"))
    return Q(status__in=LATER) & (Q(author__isnull=True) | ~Exists(reaches))


def is_without_author(draft: Draft) -> bool:
    """``without_author`` of one draft already read."""
    return draft.status in LATER and (draft.author is None or not access.has_access(draft.account, draft.author))


def _reachable(ctx: OperationContext) -> QuerySet[Draft]:
    """The drafts ``ctx`` sees: the replies of the accounts it reaches, its own new emails and the scheduled ones
    without their author; never one whose email is with its server."""
    rows = Draft.objects.filter(account__in=access.accounts_of(ctx)).exclude(status=Draft.Status.HANDED)
    return rows.filter(Q(conversation__isnull=False) | Q(author_id=actor_id(ctx)) | without_author())


def reachable_draft(ctx: OperationContext, draft_id: UUID, *, lock: bool = False) -> Draft | None:
    """The draft ``draft_id`` if ``ctx`` sees it (locked with ``lock``); ``None`` otherwise."""
    rows = _reachable(ctx).select_related("account", "conversation", "author")
    if lock:
        rows = rows.select_for_update(of=("self",))
    return rows.filter(pk=draft_id).first()


def answered_in(conversation: Conversation, message_id: UUID | None) -> Message | None:
    """The email of ``conversation`` a reply answers: ``message_id``, or by default the other side's last. One the
    conversation does not have is ``NotFound``."""
    if message_id is None:
        return answered_by_reply(conversation)
    found = conversation.messages.filter(pk=message_id).first()
    if found is None:
        raise NotFound(str(access.NO_ACCESS), code=access.NO_ACCESS_CODE)
    return found


def forwarded_source(ctx: OperationContext, draft: Draft) -> Message | None:
    """The email ``draft`` forwards, while ``ctx`` reaches it."""
    if draft.forward_of_id is None:
        return None
    return Message.objects.filter(conversation__in=access.conversations_of(ctx), pk=draft.forward_of_id).first()


def forwarded_files(draft: Draft, source: Message | None) -> list[dict]:
    """The files of ``source`` that go with the forward ``draft``, as a draft's files are read."""
    files = {file.get("id"): file for file in (source.attachments if source is not None else [])}
    keys = ("name", "content_type", "size")
    return [
        {"id": fid, **{key: files[fid].get(key) for key in keys}, "forwarded": True}
        for fid in draft.forward_files
        if fid in files
    ]


def draft_out(ctx: OperationContext, draft: Draft) -> dict:
    """A draft as every read and write returns it."""
    files = list(draft.files.order_by("created_at", "id").values("id", "name", "content_type", "size"))
    source = forwarded_source(ctx, draft)
    mine = draft.author_id is not None and draft.author_id == actor_id(ctx)
    return {
        "id": draft.id,
        "send_key": draft.send_key,
        "account_id": draft.account_id,
        "account_address": draft.account.address,
        "conversation_id": draft.conversation_id,
        "answers_id": draft.answers_id,
        "to": draft.to,
        "cc": draft.cc,
        "bcc": draft.bcc,
        "subject": draft.subject,
        "text": draft.text,
        "attachments": [*files, *forwarded_files(draft, source)],
        "forward": draft.forward,
        "reply_all": draft.reply_all,
        "forward_of": message_out(ctx, source, answered_ids(source.conversation_id, [source])) if source else None,
        "author_id": draft.author_id,
        "author_name": team_name_at(draft, "author"),
        "mine": mine,
        "orphan": not mine and is_without_author(draft),
        "status": draft.status,
        "send_at": draft.send_at,
        "saved_at": draft.saved_at,
        "version": draft.version,
        "error": draft.error_message,
    }


def recipients(ctx: OperationContext, entries: list[dict]) -> str:
    """Who ``entries`` are as the inbox names them: each by their name, else their address, masked to whoever does
    not see the customers' contact details."""
    return ", ".join(contact_shown(ctx, entry.get("name", ""), entry.get("address", "")) for entry in entries)


def _row(ctx: OperationContext, draft: Draft) -> dict:
    """A draft of «Drafts», or a scheduled email of «Scheduled» (the person's own, or one not sent without its author)."""
    subject = draft.subject
    if draft.conversation_id is not None:
        subject = composing.reply_subject(draft.conversation.subject)
    return {
        "id": draft.id,
        "conversation_id": draft.conversation_id,
        "account_id": draft.account_id,
        "account_address": draft.account.address,
        "to": draft.to,
        "recipients": recipients(ctx, draft.to),
        "subject": subject,
        "preview": " ".join(draft.text.split())[:_PREVIEW],
        "saved_at": draft.saved_at,
        "status": draft.status,
        "send_at": draft.send_at,
        "error": draft.error_message,
        "version": draft.version,
        "mine": draft.author_id is not None and draft.author_id == actor_id(ctx),
    }


# Not an assistant tool: «Drafts» and «Scheduled» of the inbox's page.
@operation(
    "email_inbox.draft.list",
    kind="query",
    permission="email_inbox.reply",
    input=DraftListIn,
    output=DraftPage,
    ai={"description": "Not an assistant tool: the inbox's «Drafts» and «Scheduled», the person's own.", "risk": "high"},
)
def list_drafts(ctx: OperationContext, params: DraftListIn) -> dict:
    """Lists the caller's drafts, latest saved first, or with scheduled their scheduled emails, the soonest first.

    The scheduled ones also bring those not sent whose author is gone or no longer reaches its account. Searchable by
    subject and text, and by address for whoever sees the customers' contact details.
    """
    mine = Q(author_id=actor_id(ctx))
    if params.scheduled:
        rows = _reachable(ctx).filter(mine | (without_author() & Q(status=Draft.Status.FAILED)), status__in=LATER)
        rows = rows.order_by("send_at", "id")
    else:
        rows = _reachable(ctx).filter(mine, status=Draft.Status.DRAFT).order_by("-saved_at", "-id")
    if params.search:
        refuse_addresses(ctx, params.search)
        # Its addresses are searched only by whoever may see them.
        fields = ("subject", "text", "conversation__subject", *(("to",) if sees_contact(ctx) else ()))
        rows = rows.filter(contains_text(params.search, *fields))
    return page(rows.select_related("account", "conversation"), params, lambda draft: _row(ctx, draft))


@operation(
    "email_inbox.draft.get",
    kind="query",
    permission="email_inbox.reply",
    input=DraftRefIn,
    output=DraftOut,
    ai={"description": "Not an assistant tool: the page of a new email reads its draft back.", "risk": "high"},
)
def get_draft(ctx: OperationContext, params: DraftRefIn) -> dict:
    """Reads a draft back, with its recipients, its text and its files, to go on writing it or to see a scheduled email.

    Only one the caller reaches: a reply of an account they have access to, a new email of their own or a scheduled one
    left without its author.
    """
    draft = reachable_draft(ctx, params.id)
    if draft is None:
        raise NotFound(str(DRAFT_GONE), code=DRAFT_GONE_CODE)
    return draft_out(ctx, draft)


@operation(
    "email_inbox.draft.for_conversation",
    kind="query",
    permission="email_inbox.view",
    input=ForConversationIn,
    output=ForConversationOut,
    ai={"description": "Not an assistant tool: the composer of a conversation reads its draft.", "risk": "high"},
)
def for_conversation(ctx: OperationContext, params: ForConversationIn) -> dict:
    """Reads what is being written in an email conversation: the reply in progress, whoever writes it, and its scheduled
    emails.

    It also brings who a reply goes to unless it names other recipients.
    """
    conversation = access.conversation(ctx, params.conversation_id)
    rows = Draft.objects.filter(conversation=conversation).select_related("account", "author")
    rows = with_shown_names(rows, "author")
    draft = rows.filter(status__in=ACTIVE).first()
    later = rows.filter(status__in=LATER).order_by("send_at", "id")
    recipient = reply_recipient(conversation, answered_by_reply(conversation))
    return {
        "draft": draft_out(ctx, draft) if draft else None,
        "scheduled": [draft_out(ctx, one) for one in later],
        "reply_to": [recipient] if recipient["address"] else [],
    }


# Not an assistant tool: the scheduler asks it.
@operation(
    "email_inbox.draft.next_due",
    kind="query",
    permission=RECEIVE,
    input=DueIn,
    output=PendingOut,
    ai=INTERNAL,
)
def next_due(ctx: OperationContext, data: DueIn) -> dict:
    """When the first draft on its way or scheduled leaves (``email_inbox.draft.send_due``); none when none is."""
    return Draft.objects.filter(status__in=DUE).aggregate(at=Min("send_at"))
