"""The photos and files of the chat's messages, kept in the business's file store under ``chat/<id>``, and brought for
whoever holds their conversation's key and for the team."""

import base64
import logging
from uuid import UUID

from django.core.files.storage import storages
from django.db.models import Q
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound, OperationError
from live.operations import AI, INTERNAL, operation

from apps.chat.models import Attachment, Conversation
from apps.chat.queries.conversations import REPLY, find_conversation
from apps.chat.queries.public import PUBLIC, by_key, opened_by
from apps.chat.schemas.messages import AttachmentIn, AttachmentOut
from apps.chat.schemas.public import PublicAttachmentIn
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


# Not an assistant tool: a file of the conversation the page's key opens, brought for the chat page.
@operation(
    "chat.public.attachment",
    kind="query",
    permission=PUBLIC,
    input=PublicAttachmentIn,
    output=AttachmentOut,
    ai=INTERNAL,
)
def public_attachment(ctx: OperationContext, data: PublicAttachmentIn) -> dict:
    with translation.override(ctx.language):
        # The file is looked up with the key's condition, in a statement of its own: a cut committed since the
        # conversation was found brings nothing.
        return handed(ctx, _of(by_key(data.key), data.attachment_id, opened_by(data.key, "message__conversation__")))


@operation(
    "chat.attachment.get",
    kind="query",
    permission=REPLY,
    input=AttachmentIn,
    output=AttachmentOut,
    ai=AI(
        description="A photo or a file a visitor of the business's website and the team sent each other, for the person "
        "to keep. Reading what they said gives its id.",
        asks={
            "en": (
                "fetch the photo Noelia sent in the website chat",
                "give me the file from Noelia's website chat",
            ),
            "es": (
                "bájame la foto que mandó Noelia por el chat de la web",
                "pásame el archivo del chat de la web de Noelia",
            ),
        },
    ),
)
def attachment_get(ctx: OperationContext, data: AttachmentIn) -> dict:
    """Brings one photo or file of a chat conversation's messages, in base64 with its name and type, for the person to
    download or keep.

    Its id comes from chat.message.list; the conversation is named by its id or by the customer's name or email."""
    return handed(ctx, _of(find_conversation(ctx, data), data.attachment_id))


def _of(conversation: Conversation, attachment_id: UUID, only: Q | None = None) -> Attachment:
    attachment = Attachment.objects.filter(only or Q(), pk=attachment_id, message__conversation=conversation).first()
    if attachment is None:
        raise NotFound(str(FILE_GONE), code="chat.file_not_found")
    return attachment
