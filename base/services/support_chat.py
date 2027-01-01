"""Writing to ERPlora's support (``base.support.send``), reading what it answered (``base.support.read``) and being told
that it did (``base.support.receive``, erplora.com's)."""

import base64
import binascii

from django.utils.translation import gettext
from live.context import OperationContext
from live.errors import InvalidPayload, NotFound
from live.operations import AI, INTERNAL, operation
from live.outbox import record_event

from base import events, support_chat
from base.models import HubUser
from base.models.support_chat import AUTHOR_MAX_LENGTH, PREVIEW_MAX_LENGTH, SupportUnread
from base.permissions import VIEW_HOME
from base.registry import internal_only
from base.schemas.support_chat import (
    SupportFileIn,
    SupportMessageOut,
    SupportReadIn,
    SupportReceiveIn,
    SupportReceiveOut,
    SupportSendIn,
    SupportUnreadOut,
)
from base.services.sessions import username_for

#: How many answers a person's row remembers as told, so that one told again is not counted twice.
REMEMBERED = 50


def _weigh(files: list[SupportFileIn]) -> None:
    """Refuses files that did not arrive whole or that weigh, together, more than an email carries."""
    total = 0
    for file in files:
        try:
            total += len(base64.b64decode(file.data, validate=True))
        except (binascii.Error, ValueError):
            message = gettext("A file did not arrive whole. Attach it again.")
            raise InvalidPayload(
                message, code="base.support_file_not_whole", fields={"attachments": message}
            ) from None
    if total > support_chat.MAX_FILES_BYTES:
        message = gettext("The files of a message may weigh %(mb)s MB at most in all.") % {
            "mb": support_chat.MAX_FILES_BYTES // (1024 * 1024)
        }
        raise InvalidPayload(message, code="base.support_files_too_large", fields={"attachments": message})


@operation(
    "base.support.send",
    kind="command",
    permission=VIEW_HOME,
    input=SupportSendIn,
    output=SupportMessageOut,
    ai=AI(
        description=(
            "Writes to ERPlora's support team in the person's chat with it, to talk to a person: a question, help with how "
            "something is done, a question about a plan, in their own words. Their account, this business, the screen and "
            "the browser go with it. Support answers in that same chat and by email to their account. Only for a person "
            "who entered with their erplora.com account, never with a PIN. The files are attached on the Support screen, "
            "never here."
        ),
        asks={
            "en": (
                "I want to talk to a person from support",
                "ask ERPlora's team which plan suits us",
                "ask support a question about closing the year",
            ),
            "es": (
                "quiero hablar con una persona de soporte",
                "pregúntale al equipo de ERPlora qué plan me conviene",
                "chatea con soporte: tengo una duda con el cierre del año",
            ),
        },
    ),
    # It waits on erplora.com: no transaction holds the hub's connection meanwhile.
    database=False,
)
def support_send(ctx: OperationContext, data: SupportSendIn) -> SupportMessageOut:
    """Sends ERPlora's support a message of the person, with words, files or both; the account, the business and the
    screen go with it.

    Kept by erplora.com, which limits how many an hour and mails it to the support team."""
    support_chat.account_of(ctx)
    text = data.text.strip()
    if not text and not data.attachments:
        message = gettext("Write a message or attach a file.")
        raise InvalidPayload(message, code="base.support_message_empty", fields={"text": message})
    _weigh(data.attachments)
    return support_chat.answered(
        ctx,
        support_chat.SEND_FILES if data.attachments else support_chat.SEND,
        {
            "text": text,
            "attachments": [file.model_dump() for file in data.attachments],
            "page": data.page,
            "browser": ctx.request.headers.get("User-Agent", "")[: support_chat.BROWSER_MAX],
        },
        SupportMessageOut,
    )


# Not an assistant tool: opening the conversation is what reads it.
@operation(
    "base.support.read",
    kind="command",
    permission=VIEW_HOME,
    input=SupportReadIn,
    output=SupportUnreadOut,
    ai=INTERNAL,
)
def support_read(ctx: OperationContext, data: SupportReadIn) -> dict:
    """Marks the person's conversation with support as read, on erplora.com first; when it cannot be reached, it stays
    unread on both sides."""
    support_chat.ask(ctx, support_chat.READ, {})
    row = SupportUnread.objects.select_for_update().filter(person__username=ctx.actor.get_username()).first()
    if row is None:
        return {"count": 0, "last_message_id": None, "last_message_at": None}
    if row.count:
        row.count, row.author_name, row.preview = 0, "", ""
        row.save(update_fields=["count", "author_name", "preview"])
        record_event(ctx, events.SUPPORT_MESSAGE_READ, {"person": str(row.person_id)})
    return {"count": 0, "last_message_id": row.last_message_id, "last_message_at": row.last_message_at}


# Not an assistant tool: erplora.com's, behind /internal/support/message.
@operation(
    "base.support.receive",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=None,
    input=SupportReceiveIn,
    output=SupportReceiveOut,
    ai=INTERNAL,
)
def support_receive(ctx: OperationContext, data: SupportReceiveIn) -> dict:
    """Support answered a person of this business: one more to read, told once however many times erplora.com says it."""
    internal_only(ctx)
    person = HubUser.objects.filter(username=username_for(data.account), is_active=True).first()
    if person is None:
        raise NotFound(gettext("Nobody in this business has that account."), code="support.unknown_person")
    row, _made = SupportUnread.objects.select_for_update().get_or_create(person=person)
    told = str(data.message_id)
    if told in row.told_ids:
        return {"created": False}
    row.told_ids = [*row.told_ids, told][-REMEMBERED:]
    row.count += 1
    # One that could not be delivered at its time may come after a newer one, which is still the last.
    if row.last_message_at is None or data.created_at >= row.last_message_at:
        row.last_message_id, row.last_message_at = data.message_id, data.created_at
        row.author_name = data.author_name.strip()[:AUTHOR_MAX_LENGTH]
        row.preview = data.preview.strip()[:PREVIEW_MAX_LENGTH]
    row.save()
    record_event(ctx, events.SUPPORT_MESSAGE_RECEIVED, {"person": str(person.id), "message": told})
    return {"created": True}
