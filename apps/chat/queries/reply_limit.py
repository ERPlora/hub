"""How many answers the team sends in a row until the customer writes again (CHAT-F19), and the read that checks an answer
before the assistant's card: past the limit, or to a conversation that is not found, no card is drawn."""

from django.utils import translation
from django.utils.translation import ngettext_lazy
from live.context import OperationContext
from live.errors import Conflict
from live.operations import INTERNAL, operation

from apps.chat.models import Conversation, Message
from apps.chat.queries.conversations import REPLIES_IN_A_ROW, REPLY, conversation_out, find_conversation
from apps.chat.schemas.conversations import ConversationOut, ReplyCheckIn

REPLY_LIMIT = ngettext_lazy(
    "The team has sent %(count)d message in a row. You can write again when the customer answers.",
    "The team has sent %(count)d messages in a row. You can write again when the customer answers.",
    "count",
)


def refuse_past_the_limit(ctx: OperationContext, conversation: Conversation) -> None:
    if conversation.replies_in_a_row >= REPLIES_IN_A_ROW:
        with translation.override(ctx.language):
            raise Conflict(REPLY_LIMIT % {"count": REPLIES_IN_A_ROW}, code="chat.reply_limit")


@operation(
    "chat.message.check",
    kind="query",
    permission=REPLY,
    input=ReplyCheckIn,
    output=ConversationOut,
    expose_api=False,
    ai=INTERNAL,
)
def message_check(ctx: OperationContext, data: ReplyCheckIn) -> dict:
    conversation = find_conversation(ctx, data)
    if data.client_key is None or not Message.objects.filter(client_key=data.client_key).exists():
        refuse_past_the_limit(ctx, conversation)
    return conversation_out(ctx, conversation)
