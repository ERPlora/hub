"""Where a file of an email is (EMAIL_INBOX-F10): in the Hub's copy while the mailbox does not have the email yet (one
sent from the Hub or left by the chat), else in the mailbox's copy of the email, at its folder and UID."""

from dataclasses import dataclass
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound

from apps.email_inbox.models import Account, Folder, OutgoingFile
from apps.email_inbox.queries.access import conversation

GONE_CODE = "email_inbox.attachment_gone"
GONE = _("This email is no longer in the mailbox.")


@dataclass(frozen=True)
class Located:
    """A file to bring: the Hub's copy, or where the mailbox has the email and the file's part in it."""

    name: str
    content_type: str
    content: bytes | None
    account: Account | None = None
    folder: str = ""
    uidvalidity: int | None = None
    uid: int | None = None
    part: str = ""


def gone() -> NotFound:
    return NotFound(str(GONE), code=GONE_CODE)


def located(ctx: OperationContext, conversation_id: UUID, attachment_id: str) -> Located:
    """Where the file ``attachment_id`` of an email of the conversation ``conversation_id`` is; a conversation out of
    reach is ``email_inbox.no_access``, a file it no longer has ``email_inbox.attachment_gone``."""
    found = conversation(ctx, conversation_id)
    for message in found.messages.exclude(attachments=[]).order_by("sent_at", "id"):
        file = next((file for file in message.attachments if file.get("id") == attachment_id), None)
        if file is None:
            continue
        copy = OutgoingFile.objects.filter(message=message, pk=attachment_id).first()
        if copy is not None:
            return Located(name=copy.name, content_type=copy.content_type, content=bytes(copy.content))
        folder = Folder.objects.filter(account_id=message.account_id, role=message.folder).first()
        if folder is None or message.uid is None or not file.get("part"):
            raise gone()
        return Located(
            name=file.get("name", ""),
            content_type=file.get("content_type", ""),
            content=None,
            account=found.account,
            folder=folder.name,
            uidvalidity=message.uidvalidity,
            uid=message.uid,
            part=file["part"],
        )
    raise gone()
