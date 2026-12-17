"""An answer of the team from the Hub: kept once by its key, signed with the name of whoever writes it, with its files in
the business's file store within the plan's space, and emailed to the customer after the COMMIT. The team sends 3 in a
row at most until the customer writes again. Answering neither reopens nor closes the conversation."""

import base64

from django.core.files.storage import storages
from django.db import IntegrityError
from django.utils import translation
from django.utils.translation import ngettext_lazy
from live.context import OperationContext
from live.errors import Conflict
from live.operations import atomic, operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.keys import seal
from apps.chat.models import Message
from apps.chat.queries.conversations import REPLIES_IN_A_ROW, REPLY, find_conversation
from apps.chat.queries.messages import message_out, preview
from apps.chat.schemas.conversations import SendIn
from apps.chat.schemas.messages import MessageOut
from base.queries.files import refuse_past_the_plans_space
from base.queries.people import actor_name

from .reply_emails import queue
from .sending import keep_file

#: The longest signature an answer keeps (``Message.author_name``).
SIGNATURE_LENGTH = 200

REPLY_LIMIT = ngettext_lazy(
    "The team has sent %(count)d message in a row. You can write again when the customer answers.",
    "The team has sent %(count)d messages in a row. You can write again when the customer answers.",
    "count",
)


@operation(
    "chat.message.send",
    kind="command",
    permission=REPLY,
    input=SendIn,
    output=MessageOut,
    ai={
        "description": "Not an assistant tool: answers a customer in the business's chat; a person of the team writes "
        "it, never the assistant or an automation alone.",
        "risk": "high",
    },
)
def send(ctx: OperationContext, data: SendIn) -> dict:
    already = Message.objects.filter(client_key=data.client_key).first()
    if already is not None:
        return message_out(already)
    conversation = find_conversation(data.conversation_id, lock=True)
    if conversation.replies_in_a_row >= REPLIES_IN_A_ROW:
        with translation.override(ctx.language):
            raise Conflict(REPLY_LIMIT % {"count": REPLIES_IN_A_ROW}, code="chat.reply_limit")
    files = [(file, base64.b64decode(file.data)) for file in data.attachments]
    if size := sum(len(content) for _file, content in files):
        refuse_past_the_plans_space(ctx, storages["hub_files"], size)
    try:
        with atomic():
            message = Message.objects.create(
                conversation=conversation,
                author=Message.Author.TEAM,
                author_name=actor_name(ctx.actor)[:SIGNATURE_LENGTH],
                text=data.text,
                client_key=data.client_key,
            )
            for file, content in files:
                keep_file(ctx, message, file, content)
            conversation.last_message_at = message.created_at
            conversation.last_message_preview = preview(message.text, [file.name for file, _content in files])
            conversation.replies_in_a_row += 1
            seal(ctx.scope, conversation)
            changed = [
                "last_message_at",
                "last_message_preview",
                "replies_in_a_row",
                "token_hash",
                "provisional_hash",
                "updated_at",
            ]
            conversation.save(update_fields=changed)
            queue(ctx, conversation, message)
            record_event(ctx, events.MESSAGE_SENT, {"id": str(message.id), "conversation_id": str(conversation.id)})
            return message_out(message)
    except IntegrityError:
        # The same key at the same moment: the other call kept it.
        return message_out(Message.objects.get(client_key=data.client_key))
