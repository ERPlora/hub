"""The automatic reply in a conversation a person of the team has (WHATSAPP_INBOX-F41): what it sends, only while nobody
has it, and resuming it by hand."""

import datetime as dt

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.whatsapp_inbox import clock, events
from apps.whatsapp_inbox.catalog_messages import ABOVE, catalog_messages
from apps.whatsapp_inbox.formatting import whatsapp_text
from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.queries.auto_reply import left_at_once
from apps.whatsapp_inbox.queries.conversations import conversation_out, find_conversation
from apps.whatsapp_inbox.queries.public_info import shown_catalog, website_address
from apps.whatsapp_inbox.queries.reads import live_conversations
from apps.whatsapp_inbox.schemas.auto_reply import AutoReplyIn, AutoReplyOut
from apps.whatsapp_inbox.schemas.conversations import ConversationOut, FlaggedOut
from apps.whatsapp_inbox.schemas.fields import ConversationRefIn
from base.services import auto_reply

from .conversations import flag
from .sending import send_texts
from .writes import _save

#: How long a menu of several messages is not sent again to who already has it: she only has to scroll up.
SAME_MENU = dt.timedelta(hours=1)


# Not an assistant tool: its people write with ``message.send``; this is what the agent's answers go out with.
@operation(
    "whatsapp_inbox.message.auto_reply",
    kind="command",
    permission="whatsapp_inbox.reply",
    input=AutoReplyIn,
    output=AutoReplyOut,
    ai=INTERNAL,
)
def send_auto_reply(ctx: OperationContext, data: AutoReplyIn) -> dict:
    # Locked: a person who writes at the same time goes first or sees the reply already sent, never both at once.
    conversation = live_conversations().select_for_update().filter(phone=data.phone).first()
    if conversation is not None and conversation.auto_reply_paused(clock.now()) and not data.after_yes:
        return {"sent": False, "message_id": None}
    menu = catalog_messages(shown_catalog(ctx), data.catalog, website_address(ctx)) if data.catalog else []
    if len(menu) > 1 and conversation is not None and _just_sent(conversation, menu):
        menu = [str(ABOVE)]
    return {"sent": True, "message_id": send_texts(ctx, data.phone, [data.text, *menu])[0]}


def _just_sent(conversation: Conversation, texts: list[str]) -> bool:
    """Whether every one of ``texts`` is already in the conversation, sent less than ``SAME_MENU`` ago."""
    sent = Message.objects.filter(
        conversation=conversation, direction=Message.Direction.OUTBOUND, sent_at__gt=clock.now() - SAME_MENU
    ).exclude(status=Message.Status.FAILED)
    wanted = {whatsapp_text(text) for text in texts}
    return wanted <= set(sent.filter(body__in=wanted).values_list("body", flat=True))


def _written_on_the_phone(conversation: Conversation, message: Message) -> bool:
    """Whether a person wrote ``message`` on the phone, not its app by itself (``services.received``)."""
    held = conversation.auto_reply_paused(clock.now())
    return message.origin == Message.Origin.PHONE_APP and (held or not left_at_once(message))


# Not an assistant tool: only the agent leaves a customer waiting for a yes; ``conversation.flag`` is the person's.
@operation(
    "whatsapp_inbox.conversation.flag_unanswered",
    kind="command",
    permission="whatsapp_inbox.reply",
    input=ConversationRefIn,
    output=FlaggedOut,
    ai=INTERNAL,
)
def flag_unanswered(ctx: OperationContext, data: ConversationRefIn) -> dict:
    """She was told to wait and the change was not approved: she needs attention, unless a person was the last of the
    business to write to her."""
    conversation = find_conversation(ctx, data.id, data.conversation, lock=True)
    last = (
        Message.objects.filter(conversation=conversation, direction=Message.Direction.OUTBOUND, source=Message.Source.LIVE)
        .exclude(status=Message.Status.FAILED)
        .exclude(kind="reaction")
        .order_by("-created_at", "-id")
        .first()
    )
    if last is not None and (last.sent_by_id is not None or _written_on_the_phone(conversation, last)):
        return {"id": conversation.id, "flagged": False}
    return flag(ctx, data)


@operation(
    "whatsapp_inbox.conversation.resume_auto_reply",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="whatsapp_inbox.reply",
    input=ConversationRefIn,
    output=ConversationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "let the automatic reply answer Nuria again",
                "resume the bot in Jorge's WhatsApp",
                "I'm done with Elena, the automatic reply can carry on",
            ),
            "es": (
                "que la respuesta automática vuelva a contestar a Nuria",
                "reanuda el bot en el WhatsApp de Jorge",
                "ya he acabado con Elena, que siga la respuesta automática",
            ),
        },
        "description": "Lets the automatic reply answer again in a WhatsApp conversation where it is paused because a "
        "person of the team has it: from the customer's next message on.",
        "risk": "normal",
        "check": "whatsapp_inbox.conversation.find",
    },
)
def resume_auto_reply(ctx: OperationContext, data: ConversationRefIn) -> dict:
    """Lets the automatic reply answer again in a WhatsApp conversation where it is paused because a person of the
    team wrote in it or has it. It answers from the customer's next message on."""
    conversation = find_conversation(ctx, data.id, data.conversation, lock=True)
    if conversation.auto_reply_paused(clock.now()):
        _save(conversation, *auto_reply.resume(conversation))
        record_event(ctx, events.AUTO_REPLY_RESUMED, {"id": str(conversation.id)})
    return conversation_out(ctx, conversation)
