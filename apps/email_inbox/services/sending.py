"""Answering in a conversation and writing a new email from an account (EMAIL_INBOX-F12, F13): the email is kept
``queued`` with its event in a short transaction and handed to the account's servers after the COMMIT
(``deliveries.deliver``); sending again one that did not leave; and the business's mail's «Send from» (F20)."""

import base64
from uuid import UUID

from django.db import IntegrityError
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, system_context
from live.errors import Conflict, NotFound, OperationError
from live.operations import atomic, get, operation
from live.outbox import record_event

from apps.customer.models import Customer
from apps.customer.services.writes import lock_customers
from apps.email_inbox import composing, events
from apps.email_inbox.models import Account, Conversation, Message, OutgoingFile
from apps.email_inbox.queries import access
from apps.email_inbox.queries.drafts import answered_by_reply, reply_recipient
from apps.email_inbox.schemas.deliveries import DeliveryRefIn
from apps.email_inbox.schemas.accounts import EmailAccountSendersIn
from apps.email_inbox.schemas.sending import AttachmentIn, RetryIn, SendIn, SentOut
from base import business_mail, outbound
from base.business import business_zone
from base.queries.people import team_name
from base.services.sessions import acting_hub_user

from .deliveries import NO_ANSWER_CODE, PASSWORD_REJECTED_CODE, REFUSED_CODE, carry, deliver

PASSWORD_REJECTED = _(
    "The account %(address)s no longer accepts its password: until it is corrected, no email arrives or leaves from "
    "it."
)
SIGNED_OUT = _(
    "The account %(address)s lost its permission at Microsoft: until someone signs in with Microsoft again, no email "
    "arrives or leaves from it."
)
NOT_RETRYABLE = _("Only an email that did not leave is sent again.")
#: What the business's mail says of an email the account's server did not take.
_NOT_SENT = {REFUSED_CODE: business_mail.REFUSED, NO_ANSWER_CODE: business_mail.UNAVAILABLE}


def stopped(account: Account) -> str:
    """Why nothing leaves ``account`` now; empty while it talks to its servers."""
    if account.status != Account.Status.PASSWORD_REJECTED:
        return ""
    why = SIGNED_OUT if account.transport == Account.Transport.GRAPH else PASSWORD_REJECTED
    return str(why % {"address": account.address})


def refuse_stopped(account: Account) -> None:
    if why := stopped(account):
        raise Conflict(why, code=PASSWORD_REJECTED_CODE)


def sent_out(message: Message) -> dict:
    return {
        "id": message.id,
        "conversation_id": message.conversation_id,
        "account_id": message.account_id,
        "status": message.status,
        "error_code": message.error_code,
        "error_message": message.error_message,
    }


def _tell(ctx: OperationContext, message: Message) -> None:
    payload = {"id": str(message.id), "conversation_id": str(message.conversation_id), "account_id": str(message.account_id)}
    record_event(ctx, events.MESSAGE_SENT, payload)


def _only_card_of(address: str) -> UUID | None:
    """The one live card with ``address``, compared without minding capitals; none when there is none or several."""
    ids = list(Customer.objects.live().filter(email__iexact=address.strip()).values_list("id", flat=True)[:2])
    return ids[0] if len(ids) == 1 else None


def card_for(address: str) -> UUID | None:
    """The one live card of ``address`` (F08), locked before the conversation that joins it, as Customers' writes lock
    a card before what points at it; read again once locked, as the write it waited for may have changed it."""
    card_id = _only_card_of(address)
    if card_id is None or not lock_customers([card_id]):
        return None
    return card_id if _only_card_of(address) == card_id else None


def keep_files(account: Account, files: list[AttachmentIn], person, **owner) -> list[dict]:
    """Keep ``files`` in the Hub for their ``owner`` (``message=`` until its mailbox has it, or ``draft=``); what
    ``Message.attachments`` says of them."""
    kept = []
    for file in files:
        content = base64.b64decode(file.data)
        row = OutgoingFile.objects.create(
            account=account,
            uploaded_by=person,
            name=file.name,
            content_type=file.content_type,
            size=len(content),
            content=content,
            **owner,
        )
        kept.append(attachment_of(row))
    return kept


def attachment_of(row: OutgoingFile) -> dict:
    """What ``Message.attachments`` says of a file kept in the Hub."""
    return {"id": str(row.id), "name": row.name, "content_type": row.content_type, "size": row.size, "content_id": "", "part": ""}


def preview(text: str) -> str:
    return " ".join(text.split())[:160]


def _addresses(given: list[str]) -> list[dict]:
    return [{"address": address, "name": ""} for address in given]


def _quote(ctx: OperationContext, answered: Message) -> str:
    text = "\n\n".join(part for part in (answered.text, answered.quoted) if part)
    when = timezone.localtime(answered.sent_at, business_zone())
    with translation.override(ctx.language):
        return composing.quotation(text, answered.from_name, answered.from_address, when)


def reply_mail(ctx: OperationContext, data: SendIn, conversation: Conversation, answered: Message | None) -> dict:
    """What a reply in ``conversation`` to ``answered`` says beyond its text: to whom, its subject, its thread and its
    quote (F12)."""
    to = _addresses(data.to) or [reply_recipient(conversation, answered)]
    if answered is None:
        return {"to": to, "subject": data.subject or conversation.subject}
    in_reply_to, references = composing.thread_of(answered.message_id, answered.references)
    return {
        "to": to,
        "subject": composing.reply_subject(data.subject or answered.subject or conversation.subject),
        "in_reply_to": in_reply_to,
        "references": " ".join(references),
        "quoted": _quote(ctx, answered),
    }


def new_conversation(account: Account, data: SendIn) -> Conversation:
    """The conversation a new email starts (F13), open and joined to the card of whom it goes to."""
    to = data.to[0]
    return Conversation.objects.create(
        account=account, contact_address=to, subject=data.subject, customer_id=card_for(to)
    )


def _touch(conversation: Conversation, message: Message) -> None:
    """The conversation's last email is the business's now: it waits for nobody's reply and has nothing unread."""
    conversation.last_message_at = message.sent_at
    conversation.last_message_subject = message.subject
    conversation.last_message_preview = preview(message.text)
    conversation.last_message_direction = Message.Direction.OUTBOUND
    conversation.unread_count = 0
    conversation.has_attachments = conversation.has_attachments or bool(message.attachments)
    conversation.save()


def queue(ctx: OperationContext, conversation: Conversation, data: SendIn, mail: dict, person) -> Message:
    """Keep the email ``queued`` in ``conversation``, signed by ``person``, and hand it to the account's servers after
    the COMMIT. ``mail`` says what it says beyond its text; a draft's email takes the draft's id and its files."""
    account, now = conversation.account, timezone.now()
    signed = team_name(person)
    message = Message.objects.create(
        account=account,
        conversation=conversation,
        direction=Message.Direction.OUTBOUND,
        origin=Message.Origin.HUB,
        status=Message.Status.QUEUED,
        message_id=composing.message_id_for(data.send_key, account.address),
        send_key=data.send_key,
        from_address=account.address,
        from_name=signed,
        text=data.text,
        sent_at=now,
        next_attempt_at=now,
        sent_by=person,
        sent_by_name=signed,
        **{"cc": _addresses(data.cc), **mail},
    )
    from_draft = OutgoingFile.objects.filter(draft_id=message.pk)
    adopted = [attachment_of(row) for row in from_draft]
    from_draft.update(message=message, draft=None)
    message.attachments = [*adopted, *keep_files(account, data.attachments, person, message=message)]
    message.save(update_fields=["attachments"])
    _touch(conversation, message)
    _tell(ctx, message)
    outbound.after_commit(deliver, ctx.scope, message.id)
    return message


def _target(ctx: OperationContext, data: SendIn) -> tuple[Conversation, dict]:
    """The conversation the email goes in and what it says beyond its text: a reply (F12) or a new email (F13)."""
    if data.conversation_id is not None:
        conversation = access.conversation(ctx, data.conversation_id, lock=True)
        refuse_stopped(conversation.account)
        return conversation, reply_mail(ctx, data, conversation, answered_by_reply(conversation))
    account = access.account(ctx, data.account_id)
    refuse_stopped(account)
    return new_conversation(account, data), {"to": _addresses(data.to), "subject": data.subject}


def _already(ctx: OperationContext, key: UUID) -> Message | None:
    """The email kept with ``key`` before, if any: the same one, never another (out of reach, as if none existed)."""
    message = Message.objects.filter(send_key=key).first()
    if message is not None:
        access.conversation(ctx, message.conversation_id)
    return message


@operation(
    "email_inbox.message.send",
    kind="command",
    permission="email_inbox.reply",
    input=SendIn,
    output=SentOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "reply by email to Ana that Thursday at 10 works",
                "email pedidos@proveedor.example asking for two boxes of shampoo",
                "answer the Reformas Lema email",
            ),
            "es": (
                "contesta por correo a Ana que el jueves a las 10 le va bien",
                "escribe un correo a pedidos@proveedor.example pidiendo dos cajas de champú",
                "responde al correo de Reformas Lema",
            ),
        },
        "description": "Writes an email from one of the business's connected email accounts and delivers it: a reply in "
        "a conversation (conversation_id; it goes to whoever the email it answers asks, in its thread, with one «Re:» "
        "and that email quoted below), or a new email (account_id, to and subject), which starts a conversation of its "
        "own. It leaves for real, once, from the account's own server, signed with the name of whoever writes it; its "
        "key is new for each email and the same on a retry.",
        # What leaves cannot be called back: the person reads the whole email on the card and sends it.
        "risk": "high",
        "items": {"attachments": lambda ctx, files: [file.name for file in files]},
    },
)
def send_message(ctx: OperationContext, data: SendIn) -> dict:
    already = _already(ctx, data.send_key)
    if already is not None:
        return sent_out(already)
    try:
        with atomic():
            conversation, mail = _target(ctx, data)
            return sent_out(queue(ctx, conversation, data, mail, acting_hub_user(ctx)))
    except IntegrityError:
        # The same key at the same time: the other request kept it and hands it over.
        return sent_out(Message.objects.get(send_key=data.send_key))


@operation(
    "email_inbox.message.retry",
    kind="command",
    permission="email_inbox.reply",
    input=RetryIn,
    output=SentOut,
    expose_api=True,
    ai={
        "asks": {
            "en": ("send again the email that did not go out", "retry the failed email to Ana"),
            "es": ("vuelve a enviar el correo que no salió", "reintenta el correo a Ana que no se envió"),
        },
        "description": "Sends again an email of the business's email accounts that its server did not take, with the "
        "same key: it never leaves twice.",
        "risk": "high",
    },
)
def retry_message(ctx: OperationContext, data: RetryIn) -> dict:
    rows = Message.objects.filter(account__in=access.accounts_of(ctx)).select_related("account")
    message = rows.select_for_update(of=("self",)).filter(pk=data.id).first()
    if message is None:
        raise NotFound(str(access.NO_ACCESS), code=access.NO_ACCESS_CODE)
    if message.origin != Message.Origin.HUB or message.status != Message.Status.FAILED:
        raise Conflict(str(NOT_RETRYABLE), code="email_inbox.not_retryable")
    refuse_stopped(message.account)
    message.status = Message.Status.QUEUED
    message.error_code = message.error_message = ""
    message.attempts, message.claimed_until, message.next_attempt_at = 0, None, timezone.now()
    message.save(
        update_fields=["status", "error_code", "error_message", "attempts", "claimed_until", "next_attempt_at"]
    )
    _tell(ctx, message)
    outbound.after_commit(deliver, ctx.scope, message.id)
    return sent_out(message)


# ── The business's mail: «Send from» (F20) ───────────────────────────────────────────────────────────────────────────


def _senders(ctx: OperationContext) -> list:
    if not ctx.has("email_inbox.reply"):
        return []
    return get("email_inbox.account.senders")(ctx, EmailAccountSendersIn()).rows


def _stopped(transport: str) -> str:
    """What the business's mail says of an account that no longer lets in: a Microsoft one is signed in to again, any
    other one gets its password corrected."""
    return business_mail.SIGNED_OUT if transport == Account.Transport.GRAPH else business_mail.PASSWORD_REJECTED


def senders_of(ctx: OperationContext) -> list[tuple[str, str]]:
    """The addresses ``ctx`` may send an invoice or a quote from, each with why nothing leaves it now."""
    return [
        (row.address, _stopped(row.transport) if row.status == Account.Status.PASSWORD_REJECTED else "")
        for row in _senders(ctx)
    ]


def _letter_in(account_id: UUID, letter: business_mail.Letter) -> SendIn:
    file = AttachmentIn(
        name=letter.filename, content_type=letter.content_type, data=base64.b64encode(letter.content).decode()
    )
    return SendIn(
        account_id=account_id,
        to=[letter.to],
        subject=letter.subject,
        text=letter.body,
        attachments=[file],
        send_key=letter.key,
    )


def send_letter(ctx: OperationContext, address: str, letter: business_mail.Letter) -> None:
    """Send ``letter`` from the account ``address`` as the person behind ``ctx``: a new email of that account (F13),
    kept and claimed in one transaction and handed to its server right away, here, as the business's mail waits for
    how it ended; ``business_mail.NotSent`` when it did not leave."""
    wanted = address.lower()
    account = next((row for row in _senders(ctx) if row.address.lower() == wanted), None)
    if account is None:
        raise business_mail.NotSent(business_mail.UNAVAILABLE)
    system = system_context(ctx.scope)
    try:
        with atomic():
            sent = get("email_inbox.message.send")(ctx, _letter_in(account.id, letter))
            claimed = get("email_inbox.message.claim_delivery")(system, DeliveryRefIn(id=sent.id))
    except OperationError as refused:
        stopped = refused.code == PASSWORD_REJECTED_CODE
        raise business_mail.NotSent(_stopped(account.transport) if stopped else business_mail.UNAVAILABLE) from None
    if claimed.claimed:
        carry(system, sent.id, claimed.step, retry=False)
    status, code = Message.objects.filter(pk=sent.id).values_list("status", "error_code").get()
    if status == Message.Status.SENT:
        return
    if code == PASSWORD_REJECTED_CODE:
        raise business_mail.NotSent(_stopped(account.transport))
    raise business_mail.NotSent(_NOT_SENT.get(code, business_mail.UNAVAILABLE))
