"""Opening a file of an email (EMAIL_INBOX-F10): brought from the mailbox when it is opened, never kept in the Hub;
nothing changes, neither here nor in the mailbox. A file of an email the mailbox does not have yet is served from the
Hub's copy."""

import base64

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import OperationError
from live.operations import operation

from apps.email_inbox import folders, mailserver, parsing
from apps.email_inbox.queries.attachments import Located, gone, located
from apps.email_inbox.schemas.attachments import AttachmentFetchIn, AttachmentOut

UNREACHABLE_CODE = "email_inbox.mailbox_unreachable"
UNREACHABLE = _("The attachment could not be brought from the mailbox. Try again in a few minutes.")


@operation(
    "email_inbox.attachment.fetch",
    kind="command",
    permission="email_inbox.view",
    input=AttachmentFetchIn,
    output=AttachmentOut,
    ai={
        "description": "Not an assistant tool: opening a file of an email brings it from the mailbox to the screen.",
        "risk": "high",
    },
)
def fetch(ctx: OperationContext, data: AttachmentFetchIn) -> dict:
    found = located(ctx, data.conversation_id, data.attachment_id)
    content = found.content if found.content is not None else _from_the_mailbox(found)
    return {
        "filename": found.name,
        "content_type": found.content_type,
        "content_base64": base64.b64encode(content).decode(),
    }


def _from_the_mailbox(found: Located) -> bytes:
    """The file's content, from the mailbox's copy of its email (opened read-only, fetched without marking it read)."""
    try:
        with mailserver.imap(mailserver.incoming(found.account), mailserver.password_of(found.account)) as client:
            opened = folders.open_folder(client, found.folder)
            raw = folders.fetch_whole(client, found.uid) if opened.uidvalidity == found.uidvalidity else None
    except mailserver.Refused:
        raise gone() from None
    except mailserver.MailServerError:
        raise OperationError(str(UNREACHABLE), code=UNREACHABLE_CODE, status=503) from None
    file = parsing.attachment_content(raw, found.part) if raw is not None else None
    if file is None:
        raise gone()
    return file[2]
