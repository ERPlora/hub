"""Where a file of an email is (EMAIL_INBOX-F10): in the Hub's copy while the mailbox does not have the email yet (one
sent from the Hub), else in the mailbox's copy of the email, at its folder and UID, or by its id at
Microsoft for a Microsoft account.

``email_inbox.attachment.locate`` is what ``email_inbox.attachment.fetch``, which waits on the mailbox with no database
of its own, reads apart (``base.outbound.apart``), with the access of whoever asks."""

import base64

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.email_inbox.models import Folder, Message, OutgoingFile
from apps.email_inbox.queries.access import conversation, conversations_of
from apps.email_inbox.schemas.attachments import AttachmentFetchIn, LocatedOut

GONE_CODE = "email_inbox.attachment_gone"
GONE = _("This email is no longer in the mailbox.")


def gone() -> NotFound:
    return NotFound(str(GONE), code=GONE_CODE)


@operation(
    "email_inbox.attachment.locate",
    kind="query",
    permission="email_inbox.view",
    input=AttachmentFetchIn,
    output=LocatedOut,
    ai={
        "description": "Not an assistant tool: where a file of an email is, read apart from opening it.",
        "risk": "high",
    },
)
def locate(ctx: OperationContext, data: AttachmentFetchIn) -> dict:
    """Where the file ``attachment_id`` of an email of the conversation is; a conversation out of reach is
    ``email_inbox.no_access``, a file it no longer has ``email_inbox.attachment_gone``."""
    found = conversation(ctx, data.conversation_id)
    for message in found.messages.exclude(attachments=[]).order_by("sent_at", "id"):
        file = file_of(message, data.attachment_id)
        if file is not None:
            return where_is(*_origin(ctx, message, file))
    raise gone()


def file_of(message: Message, file_id: str) -> dict | None:
    return next((file for file in message.attachments if file.get("id") == file_id), None)


def _origin(ctx: OperationContext, message: Message, file: dict) -> tuple[Message, dict]:
    """Where a file is read from: its own email, or, for a forwarded one whose email's copy is not read yet, the
    forwarded email, while ``ctx`` reaches it."""
    forwarded = file.get("forwarded")
    if file.get("part") or not forwarded:
        return message, file
    source = Message.objects.filter(conversation__in=conversations_of(ctx), pk=forwarded["message_id"]).first()
    original = file_of(source, forwarded["id"]) if source is not None else None
    if original is None:
        raise gone()
    return source, original


def where_is(message: Message, file: dict) -> dict:
    """Where ``file`` of ``message`` is: its content, while the Hub keeps a copy of it; else its place in the mailbox
    (``email_inbox.attachment_gone`` when it has none)."""
    copy = OutgoingFile.objects.filter(message=message, pk=file["id"]).first()
    if copy is not None:
        content = base64.b64encode(bytes(copy.content)).decode()
        return {"name": copy.name, "content_type": copy.content_type, "content_base64": content}
    if not file.get("part"):
        raise gone()
    named = {"name": file.get("name", ""), "content_type": file.get("content_type", ""), "part": file["part"]}
    if message.remote_id:
        return {**named, "account_id": message.account_id, "remote_id": message.remote_id}
    folder = Folder.objects.filter(account_id=message.account_id, role=message.folder).first()
    if folder is None or message.uid is None:
        raise gone()
    return {
        **named,
        "account_id": message.account_id,
        "folder": folder.name,
        "uidvalidity": message.uidvalidity,
        "uid": message.uid,
    }
