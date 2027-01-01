"""An answer of the team from the Hub: kept once by its key, signed with the name of whoever writes it, with its files in
the business's file store within the plan's space, and emailed to the customer after the COMMIT. The team sends 3 in a
row at most until the customer writes again. Answering neither reopens nor closes the conversation."""

import base64

from django.core.files.storage import storages
from django.db import IntegrityError
from live.context import OperationContext
from live.operations import atomic, operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.keys import seal
from apps.chat.models import Message
from apps.chat.queries.conversations import REPLY, find_conversation
from apps.chat.queries.messages import message_out, preview
from apps.chat.queries.reply_limit import refuse_past_the_limit
from apps.chat.schemas.conversations import SendIn
from apps.chat.schemas.messages import FileIn, MessageOut
from base.queries.files import refuse_past_the_plans_space
from base.queries.people import acting_name

from .attempts import kept_before
from .reply_emails import queue
from .sending import keep_file

#: The longest signature an answer keeps (``Message.author_name``).
SIGNATURE_LENGTH = 200


def file_names(ctx: OperationContext, files: list[FileIn]) -> list[str]:
    """The files of an answer as the assistant's card says them."""
    return [file.name for file in files]


@operation(
    "chat.message.send",
    kind="command",
    permission=REPLY,
    input=SendIn,
    output=MessageOut,
    ai={
        "description": "Answers a visitor of the business's website in their chat with the team, by their name or email: "
        "they read it there, signed with the person's name, and get an email. Up to 3 answers in a row until the visitor "
        "speaks again. Give a new client_key per answer (the same one if you retry it): it is kept once.",
        "risk": "high",
        "check": ("chat.conversation.get", "chat.message.check"),
        "items": {"attachments": file_names},
        "asks": {
            "en": (
                "reply to Noelia in the website chat: we open at nine",
                "answer Noelia's website chat that we have a table tomorrow",
            ),
            "es": (
                "contesta a Noelia por el chat de la web: abrimos a las nueve",
                "respóndele a Noelia en el chat de la web que mañana hay mesa",
            ),
        },
    },
)
def send(ctx: OperationContext, data: SendIn) -> dict:
    """Sends the team's answer in a chat conversation: the customer reads it on the chat page, signed with the sender's
    name, and gets it by email.

    The conversation is named by its id or by the customer's name or email; no email goes to a customer who stopped
    them. Text, files (5 at most, 20 MB in all) or both; up to 3 answers in a row until the customer writes again. A new
    client_key per answer, the same one on a retry: it is kept once."""
    already = kept_before(ctx, data.client_key, data.text, data.attachments)
    if already is not None:
        return message_out(already)
    conversation = find_conversation(ctx, data, lock=True)
    refuse_past_the_limit(ctx, conversation)
    files = [(file, base64.b64decode(file.data)) for file in data.attachments]
    if size := sum(len(content) for _file, content in files):
        refuse_past_the_plans_space(ctx, storages["hub_files"], size)
    try:
        with atomic():
            message = Message.objects.create(
                conversation=conversation,
                author=Message.Author.TEAM,
                author_name=acting_name(ctx)[:SIGNATURE_LENGTH],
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
