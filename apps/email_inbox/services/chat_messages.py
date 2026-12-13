"""What the business's chat leaves in the inbox: its visitor's message, kept as an email received (EMAIL_INBOX-F05) in a
conversation of the chat's own, and put into the mailbox's inbox after the COMMIT (``deliveries.deliver``) so that the
mailbox has it as any other email."""

from django.db import IntegrityError
from django.utils import timezone
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, atomic, operation
from live.outbox import record_event

from apps.customer.services.writes import lock_card_with_email
from apps.email_inbox import composing, events
from apps.email_inbox.models import Account, Conversation, Message, View
from apps.email_inbox.queries import access
from apps.email_inbox.queries.deliveries import RECEIVE
from apps.email_inbox.schemas.chat_messages import ReceiveIn, ReceiveOut
from base import outbound

from .deliveries import deliver
from .sending import keep_files, preview


def _out(message: Message) -> dict:
    return {"conversation_id": message.conversation_id, "message_id": message.id}


def _conversation(ctx: OperationContext, account: Account, data: ReceiveIn) -> Conversation:
    """The chat's conversation the message goes in: the one given, of that account; a new one for the first."""
    if data.conversation_id is None:
        return Conversation.objects.create(
            account=account,
            contact_address=data.from_address,
            contact_name=data.from_name,
            subject=data.subject,
            channel=Conversation.Channel.CHAT,
            customer_id=lock_card_with_email(data.from_address),
        )
    conversation = access.conversation(ctx, data.conversation_id, lock=True)
    if conversation.account_id != account.id:
        raise NotFound(str(access.NO_ACCESS), code=access.NO_ACCESS_CODE)
    return conversation


def _received(conversation: Conversation, message: Message, footer: str) -> None:
    """A message of the other side: the conversation is open again, in «Important», with one more unread."""
    conversation.status = Conversation.Status.OPEN
    conversation.view = View.IMPORTANT
    conversation.unread_count += 1
    conversation.last_message_at = conversation.last_inbound_at = message.sent_at
    conversation.last_message_subject = message.subject
    conversation.last_message_preview = preview(message.text)
    conversation.last_message_direction = Message.Direction.INBOUND
    conversation.has_attachments = conversation.has_attachments or bool(message.attachments)
    conversation.reply_footer = footer or conversation.reply_footer
    conversation.save()


def _keep(ctx: OperationContext, account: Account, data: ReceiveIn) -> Message:
    conversation = _conversation(ctx, account, data)
    earlier = conversation.messages.order_by("-sent_at", "-id").first()
    in_reply_to, references = composing.thread_of(earlier.message_id, earlier.references) if earlier else ("", ())
    now = timezone.now()
    message = Message.objects.create(
        account=account,
        conversation=conversation,
        direction=Message.Direction.INBOUND,
        origin=Message.Origin.CHAT,
        status=Message.Status.RECEIVED,
        message_id=composing.message_id_for(data.client_key, account.address),
        send_key=data.client_key,
        in_reply_to=in_reply_to,
        references=" ".join(references),
        from_address=data.from_address,
        from_name=data.from_name,
        to=[{"address": account.address, "name": ""}],
        reply_to=[{"address": data.from_address, "name": data.from_name}],
        subject=data.subject or conversation.subject,
        text=data.text,
        sent_at=now,
        next_attempt_at=now,
    )
    message.attachments = keep_files(account, message, data.attachments, None)
    message.save(update_fields=["attachments"])
    _received(conversation, message, data.reply_footer)
    payload = {"id": str(message.id), "conversation_id": str(conversation.id), "account_id": str(account.id)}
    record_event(ctx, events.MESSAGE_RECEIVED, payload)
    outbound.after_commit(deliver, ctx.scope, message.id)
    return message


# Not an assistant tool: the business's chat calls it, as the system, for its visitor.
@operation(
    "email_inbox.message.receive",
    kind="command",
    permission=RECEIVE,
    input=ReceiveIn,
    output=ReceiveOut,
    ai=INTERNAL,
)
def receive_message(ctx: OperationContext, data: ReceiveIn) -> dict:
    already = Message.objects.filter(send_key=data.client_key).first()
    if already is not None:
        return _out(already)
    account = access.account(ctx, data.account_id)
    try:
        with atomic():
            return _out(_keep(ctx, account, data))
    except IntegrityError:
        # The same key at the same time: the other call kept it.
        return _out(Message.objects.get(send_key=data.client_key))
