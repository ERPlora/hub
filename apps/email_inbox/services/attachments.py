"""Opening a file of an email (EMAIL_INBOX-F10): brought from the mailbox when it is opened, never kept in the Hub;
nothing changes, neither here nor in the mailbox. A file of an email the mailbox does not have yet is served from the
Hub's copy. The email of a Microsoft account is brought whole through Graph by its id at Microsoft.

The operation waits on the mailbox with no database of its own (``database=False``): where the file is, and the
account to ask, are read apart (``base.outbound.apart``) before the wait, with the access of whoever asks."""

import base64

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, Scope
from live.errors import OperationError
from live.operations import operation

from apps.email_inbox import folders, mailserver, parsing
from apps.email_inbox.models import Account
from apps.email_inbox.queries.attachments import gone, locate
from apps.email_inbox.schemas.attachments import AttachmentFetchIn, AttachmentOut, LocatedOut
from base import outbound

from .grants import mailbox_of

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
    # It waits on the mailbox: no transaction holds the business's database meanwhile.
    database=False,
)
def fetch(ctx: OperationContext, data: AttachmentFetchIn) -> dict:
    """Opens a file of an email of a conversation: its name, its type and its content in base64.

    It is brought from the mailbox, read-only and without marking the email read, or from the Hub's own copy while an
    email sent from the Hub is not in the mailbox yet.
    """
    found, account = outbound.apart(_where_it_is, ctx, data)
    content = found.content_base64
    if content is None:
        content = base64.b64encode(_from_the_mailbox(ctx.scope, found, account)).decode()
    return {"filename": found.name, "content_type": found.content_type, "content_base64": content}


def _where_it_is(ctx: OperationContext, data: AttachmentFetchIn) -> tuple[LocatedOut, Account | None]:
    """Where the file is, and the account whose mailbox has it (none for the Hub's copy)."""
    found = locate(ctx, data)
    if found.content_base64 is not None:
        return found, None
    account = Account.objects.filter(pk=found.account_id).first()
    if account is None:
        raise gone()
    return found, account


def _from_the_mailbox(scope: Scope, found: LocatedOut, account: Account) -> bytes:
    """The file's content, from the mailbox's copy of its email (opened read-only, fetched without marking it read)."""
    try:
        raw = whole_email(scope, found, account, apart=True)
    except mailserver.Refused:
        raise gone() from None
    except mailserver.MailServerError:
        raise OperationError(str(UNREACHABLE), code=UNREACHABLE_CODE, status=503) from None
    file = parsing.attachment_content(raw, found.part) if raw is not None else None
    if file is None:
        raise gone()
    return file[2]


def whole_email(scope: Scope, found: LocatedOut, account: Account, *, apart: bool) -> bytes | None:
    """The mailbox's copy of the email, whole (opened read-only, fetched without marking it read); ``None`` when it is
    no longer where it was read. ``apart``: from an operation with no database of its own."""
    if found.remote_id:
        with mailbox_of(scope, account, apart=apart) as mailbox:
            return mailbox.mime(found.remote_id)
    with mailserver.imap(mailserver.incoming(account), mailserver.password_of(account)) as client:
        opened = folders.open_folder(client, found.folder)
        return folders.fetch_whole(client, found.uid) if opened.uidvalidity == found.uidvalidity else None
