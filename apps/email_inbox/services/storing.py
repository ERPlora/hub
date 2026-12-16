"""Keeping what a reading of a mailbox brought (EMAIL_INBOX-F05, F06, F08, F14), batch by batch.

Each email goes to the conversation of its thread (``threads``), or starts one with the other side: whom it asks to be
answered, else its sender; whom it went to for one of the sent folder. One email per Message-ID in an account: one the
Hub sent, or the business's chat left, comes back from the mailbox and only learns where it is there. An email of the
other side counts as unread and opens its conversation again; one from the sent folder that did not leave the Hub is
the business's answer from another mail program. A conversation keeps its view unless the sender's chosen view, or a
person's email in «Other», says otherwise (``classify``). The conversation joins the one customer card with its address.
What the first reading brings of the last 30 days comes closed and tells nobody.
"""

from django.db.models import Max, Q
from django.utils import timezone
from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.customer.models import Customer
from apps.customer.services.writes import lock_customers
from apps.email_inbox import classify, events, threads
from apps.email_inbox.models import Account, Conversation, Folder, Message, OutgoingFile, SenderRule, View
from apps.email_inbox.queries.customers import only_card_of
from apps.email_inbox.queries.sync import READING_HOLD, RECEIVE
from apps.email_inbox.schemas.storing import ReadEmailIn, RemoveGoneIn, RemoveGoneOut, StoreIn, StoreOut

from .drafts import keep_written

SENT = Folder.Role.SENT
PREVIEW_MAX = 160


@operation(
    "email_inbox.message.store",
    kind="command",
    permission=RECEIVE,
    input=StoreIn,
    output=StoreOut,
    ai={
        "description": "Not an assistant tool: keeps a batch of the emails a reading of a mailbox brought, each in "
        "the conversation of its thread, and where the reading of its folder was left.",
        "risk": "high",
    },
)
def store(ctx: OperationContext, data: StoreIn) -> dict:
    cards = locked_cards_of({_contact(item, outbound=data.folder == SENT)[0] for item in data.emails})
    account = Account.objects.select_for_update().filter(pk=data.account_id).first()
    if account is None:
        return {"found": False, "stored": 0, "matched": 0}
    account.sync_claimed_until = timezone.now() + READING_HOLD
    account.save(update_fields=["sync_claimed_until", "updated_at"])
    known = {
        message.message_id: message
        for message in Message.objects.select_for_update().filter(
            account=account, message_id__in=[item.message_id for item in data.emails]
        )
    }
    stored = matched = 0
    for item in sorted(data.emails, key=lambda item: (item.uid or 0, item.sent_at)):
        if item.message_id in known:
            _found_in_the_mailbox(known[item.message_id], item, data)
            matched += 1
        else:
            known[item.message_id] = _keep(ctx, account, item, data, cards)
            stored += 1
    _leave_folder(account, data)
    return {"found": True, "stored": stored, "matched": matched}


def _leave_folder(account: Account, data: StoreIn) -> None:
    """Where the folder's reading is left, once this batch says so: its last UID over IMAP, its link through Graph."""
    if data.last_uid is not None:
        left = {"uidvalidity": data.uidvalidity, "last_uid": data.last_uid}
    elif data.delta_link is not None:
        left = {"delta_link": data.delta_link}
    else:
        return
    Folder.objects.update_or_create(account=account, role=data.folder, defaults={"name": data.name, **left})


@operation(
    "email_inbox.message.remove_gone",
    kind="command",
    permission=RECEIVE,
    input=RemoveGoneIn,
    output=RemoveGoneOut,
    ai={
        "description": "Not an assistant tool: takes out of the inbox the emails a reading no longer found in their "
        "folder of the mailbox, and a conversation left without emails.",
        "risk": "high",
    },
)
def remove_gone(ctx: OperationContext, data: RemoveGoneIn) -> dict:
    if not (data.uids or data.remote_ids) or not Account.objects.select_for_update().filter(pk=data.account_id).exists():
        return {"removed": 0}
    gone = Q(remote_id__in=data.remote_ids) if data.remote_ids else Q(uidvalidity=data.uidvalidity, uid__in=data.uids)
    rows = Message.objects.filter(gone, account_id=data.account_id, folder=data.folder)
    touched = set(rows.values_list("conversation_id", flat=True))
    conversations = list(Conversation.objects.select_for_update().filter(pk__in=touched).order_by("id"))
    removed = rows.count()
    rows.delete()
    for conversation in conversations:
        _settle(ctx, conversation)
    return {"removed": removed}


def locked_cards_of(addresses) -> dict[str, object]:
    """The one live card of each address (lowercased) of ``addresses``, locked in id order before the conversations
    they join (as Customers' writes lock a card before what points at it); an address with none or several, none.
    Each card is read again once locked: the write it waited for may have changed its address or taken it out."""
    wanted = {address.lower(): only_card_of(address) for address in addresses if address}
    lock_customers([card_id for card_id in wanted.values() if card_id is not None])
    return {
        address: card_id
        for address, card_id in wanted.items()
        if card_id is not None and only_card_of(address) == card_id
    }


def link_to_card(ctx: OperationContext, conversation: Conversation, card_id) -> bool:
    """Join ``conversation`` to ``card_id`` when it has no live card: a card a person chose stays."""
    if card_id is None or card_id == conversation.customer_id:
        return False
    if conversation.customer_id is not None and Customer.objects.live().filter(pk=conversation.customer_id).exists():
        return False
    set_card(ctx, conversation, card_id)
    return True


def set_card(ctx: OperationContext, conversation: Conversation, card_id) -> None:
    """Join ``conversation`` to ``card_id`` (none: to no card) and say so."""
    conversation.customer_id = card_id
    conversation.save(update_fields=["customer", "updated_at"])
    record_event(
        ctx,
        events.CUSTOMER_LINKED,
        {
            "id": str(conversation.id),
            "account_id": str(conversation.account_id),
            "customer_id": None if card_id is None else str(card_id),
        },
    )


def _keep(ctx: OperationContext, account: Account, item: ReadEmailIn, data: StoreIn, cards: dict) -> Message:
    outbound = data.folder == SENT
    conversation, new = _conversation_for(account, item, outbound=outbound, history=data.history)
    message = Message.objects.create(
        account=account,
        conversation=conversation,
        direction=Message.Direction.OUTBOUND if outbound else Message.Direction.INBOUND,
        origin=Message.Origin.MAILBOX,
        status=Message.Status.SENT if outbound else Message.Status.RECEIVED,
        folder=data.folder,
        uidvalidity=data.uidvalidity,
        **item.model_dump(exclude={"attachments"}),
        attachments=[file.model_dump() for file in item.attachments],
    )
    if not outbound:
        _received(conversation, item, new=new, history=data.history)
    _newest(conversation, message)
    conversation.save()
    link_to_card(ctx, conversation, cards.get(conversation.contact_key))
    if not data.history:
        record_event(
            ctx,
            events.MESSAGE_RECEIVED,
            {"id": str(message.id), "conversation_id": str(conversation.id), "account_id": str(account.id)},
        )
    return message


def _conversation_for(account: Account, item: ReadEmailIn, *, outbound: bool, history: bool):
    """The conversation of ``item``'s thread, locked; a new one with its other side when it answers none."""
    conversation_id = _thread_of(account, item)
    if conversation_id is not None:
        return Conversation.objects.select_for_update().get(pk=conversation_id), False
    address, name = _contact(item, outbound=outbound)
    conversation = Conversation.objects.create(
        account=account,
        contact_address=address,
        contact_name=name,
        subject=item.subject,
        status=Conversation.Status.CLOSED if history else Conversation.Status.OPEN,
    )
    return conversation, True


def _thread_of(account: Account, item: ReadEmailIn):
    """The conversation of the first email ``item`` answers that the account has; else of one already kept that
    answers ``item`` (read before it: the other folder, or out of order)."""
    answered = threads.answered(item.in_reply_to, item.references)
    found = dict(
        Message.objects.filter(account=account, message_id__in=answered).values_list("message_id", "conversation_id")
    )
    for message_id in answered:
        if message_id in found:
            return found[message_id]
    mid = item.message_id
    answering = Q(in_reply_to=mid) | Q(references=mid) | Q(references__startswith=f"{mid} ")
    answering |= Q(references__endswith=f" {mid}") | Q(references__contains=f" {mid} ")
    return Message.objects.filter(account=account).filter(answering).values_list("conversation_id", flat=True).first()


def _contact(item: ReadEmailIn, *, outbound: bool) -> tuple[str, str]:
    """The other side of a conversation ``item`` starts: whom it went to, for the business's own email; else whom it
    asks to be answered, else its sender."""
    if outbound:
        first = item.to[0] if item.to else None
    else:
        first = item.reply_to[0] if item.reply_to else None
        if first is None:
            return item.from_address, item.from_name
    return (first.address, first.name) if first is not None else ("", "")


def _received(conversation: Conversation, item: ReadEmailIn, *, new: bool, history: bool) -> None:
    """The other side wrote: its view, the time of its last email and, unless it is history, unread and open."""
    chosen = _chosen_view(conversation.account_id, item)
    view = classify.view_of(item.headers, item.from_address, chosen=chosen)
    if new or chosen or view == View.IMPORTANT:
        conversation.view = view
    if conversation.last_inbound_at is None or item.sent_at > conversation.last_inbound_at:
        conversation.last_inbound_at = item.sent_at
    conversation.last_inbound_stored_at = timezone.now()
    if not history:
        conversation.unread_count += 1
        conversation.status = Conversation.Status.OPEN


def _chosen_view(account_id, item: ReadEmailIn) -> str | None:
    """The view chosen for good for the email's sender in the account; for whom it asks to be answered, else."""
    senders = [item.from_address.lower(), *(address.address.lower() for address in item.reply_to[:1])]
    chosen = dict(SenderRule.objects.filter(account_id=account_id, sender__in=senders).values_list("sender", "view"))
    return next((chosen[sender] for sender in senders if sender in chosen), None)


def _newest(conversation: Conversation, message: Message) -> None:
    if has_files(message.attachments, message.html):
        conversation.has_attachments = True
    if conversation.last_message_at is None or message.sent_at >= conversation.last_message_at:
        conversation.last_message_at = message.sent_at
        conversation.last_message_subject = message.subject
        conversation.last_message_preview = " ".join(message.text.split())[:PREVIEW_MAX]
        conversation.last_message_direction = message.direction


def _found_in_the_mailbox(message: Message, item: ReadEmailIn, data: StoreIn) -> None:
    """An email the inbox already has (sent from the Hub, left by the chat, or read before) learns where it is in the
    mailbox: its files there no longer need their copy in the Hub. One already read in the other folder stays."""
    if message.folder not in ("", data.folder):
        return
    message.folder, message.uidvalidity, message.uid = data.folder, data.uidvalidity, item.uid
    message.remote_id = item.remote_id
    message.attachments, placed = _with_parts(message.attachments, item.attachments)
    message.in_sent_folder = message.in_sent_folder or data.folder == SENT
    message.save(update_fields=["folder", "uidvalidity", "uid", "remote_id", "attachments", "in_sent_folder"])
    OutgoingFile.objects.filter(message=message, name__in=placed).delete()


def _with_parts(kept: list[dict], read) -> tuple[list[dict], set[str]]:
    """The Hub's files of an email with where each is in the mailbox's copy (by name, in order), keeping their ids;
    and the names placed. An email the Hub knew no files of takes the mailbox's."""
    if not kept:
        return [file.model_dump() for file in read], set()
    waiting: dict[str, list] = {}
    for file in read:
        waiting.setdefault(file.name, []).append(file)
    merged, placed = [], set()
    for file in kept:
        twins = waiting.get(file.get("name", ""))
        if twins:
            merged.append({**file, "part": twins.pop(0).part})
            placed.add(file["name"])
        else:
            merged.append(file)
    return merged, placed


def has_files(attachments: list[dict], html: str) -> bool:
    """Whether an email carries a file to show under it: a picture inside its formatted text is not one."""
    return any(not (file.get("content_id") and f"cid:{file['content_id']}" in html) for file in attachments)


def _settle(ctx: OperationContext, conversation: Conversation) -> None:
    """What a conversation shows once some of its emails left: its last email, its files and no more unread than the
    other side's emails it has; none left, it leaves the inbox, and what somebody wrote in it stays as a new email."""
    messages = conversation.messages.all()
    latest = messages.order_by("-sent_at", "-id").first()
    if latest is None:
        keep_written(ctx, conversation)
        conversation.delete()
        return
    inbound = messages.filter(direction=Message.Direction.INBOUND)
    conversation.last_message_at = None
    conversation.has_attachments = any(has_files(files, html) for files, html in messages.values_list("attachments", "html"))
    _newest(conversation, latest)
    conversation.last_inbound_at = inbound.aggregate(at=Max("sent_at"))["at"]
    conversation.unread_count = min(conversation.unread_count, inbound.count())
    conversation.save()
