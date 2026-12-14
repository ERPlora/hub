"""The photos and files of the chat's messages, kept in the business's file store under ``chat/<id>``, and brought for
the device that holds their conversation and for the team."""

import base64
import logging

from django.core.files.storage import storages
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound, OperationError
from live.operations import INTERNAL, operation

from apps.chat.models import Attachment, Conversation
from apps.chat.queries.conversations import REPLY, find_conversation
from apps.chat.queries.devices import held
from apps.chat.queries.public import PUBLIC
from apps.chat.schemas.messages import AttachmentIn, AttachmentOut
from base.files.store import STORE_ERRORS
from base.operations import hub_id
from base.storage import hub_prefix

logger = logging.getLogger(__name__)

#: Where the chat keeps its files under the business's prefix.
FOLDER = "chat/"
UNREADABLE = _("The file could not be brought. Try again.")
FILE_GONE = _("That file is no longer in this conversation.")


def stored(ctx: OperationContext, file_key: str) -> str:
    """Where the file ``file_key`` is in the store: under the prefix of ``ctx``'s business, never another's."""
    return f"{hub_prefix(hub_id(ctx.scope))}/{file_key}"


def handed(ctx: OperationContext, attachment: Attachment) -> dict:
    """The file ``attachment`` keeps, in base64."""
    try:
        with storages["hub_files"].open(stored(ctx, attachment.file_key), "rb") as kept:
            content = kept.read()
    except STORE_ERRORS as failure:
        logger.exception("chat file %s could not be read", attachment.id)
        raise OperationError(str(UNREADABLE), code="chat.file_unavailable", status=503) from failure
    return {
        "filename": attachment.name,
        "content_type": attachment.content_type,
        "content_base64": base64.b64encode(content).decode("ascii"),
    }


# Not an assistant tool: a file of a conversation of this device, brought for the chat page.
@operation(
    "chat.public.attachment",
    kind="query",
    permission=PUBLIC,
    input=AttachmentIn,
    output=AttachmentOut,
    ai=INTERNAL,
)
def public_attachment(ctx: OperationContext, data: AttachmentIn) -> dict:
    with translation.override(ctx.language):
        return handed(ctx, _of(held(ctx, data.conversation_id), data))


# Not an assistant tool (see chat.settings.get).
@operation("chat.attachment.get", kind="query", permission=REPLY, input=AttachmentIn, output=AttachmentOut, ai=INTERNAL)
def attachment_get(ctx: OperationContext, data: AttachmentIn) -> dict:
    return handed(ctx, _of(find_conversation(data.conversation_id), data))


def _of(conversation: Conversation, data: AttachmentIn) -> Attachment:
    attachment = Attachment.objects.filter(pk=data.attachment_id, message__conversation=conversation).first()
    if attachment is None:
        raise NotFound(str(FILE_GONE), code="chat.file_not_found")
    return attachment
