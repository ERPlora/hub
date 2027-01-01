"""A message sent again with its key (CHAT-F06, CHAT-F08): the answer of the first try may have been lost on its way,
and the retry gets the message that try kept instead of a second one. The key with another text or other files is
another message: it is refused, never answered with the earlier one as if it were the new one."""

import base64
from uuid import UUID

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict

from apps.chat.models import Message
from apps.chat.schemas.messages import FileIn

KEY_REUSED = _("Another message was already sent with this message's key. Send this one with a key of its own.")


def kept_before(ctx: OperationContext, key: UUID, text: str, files: list[FileIn]) -> Message | None:
    """The message an earlier send with ``key`` kept, if it is this one."""
    message = Message.objects.filter(client_key=key).first()
    if message is None or _same(message, text, files):
        return message
    with translation.override(ctx.language):
        raise Conflict(str(KEY_REUSED), code="chat.attempt_key_reused")


def _same(message: Message, text: str, files: list[FileIn]) -> bool:
    """Its words and its files, by name, type and size: what the message keeps of them."""
    if message.text != text:
        return False
    kept = sorted(message.attachments.values_list("name", "content_type", "size"))
    return kept == sorted((file.name, file.content_type, len(base64.b64decode(file.data))) for file in files)
