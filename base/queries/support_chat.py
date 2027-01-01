"""Reading the support chat: the conversation and its files, which erplora.com keeps, and what the person has not read
of what support answered."""

import base64

from live.context import OperationContext
from live.operations import operation

from base import bell, home, support_chat
from base.account_session import session_account
from base.models.support_chat import SupportUnread
from base.permissions import VIEW_HOME
from base.schemas.support_chat import (
    SupportAttachmentFileOut,
    SupportAttachmentIn,
    SupportMessagesIn,
    SupportMessagesOut,
    SupportUnreadIn,
    SupportUnreadOut,
)


#: The notice of the person's device, as its sources name it (``base.notice.list``).
NOTICE = "base.support_reply"


def _unread(ctx: OperationContext) -> SupportUnread | None:
    """What support answered the person of ``ctx`` and they have not read, or ``None``."""
    return SupportUnread.objects.filter(person__username=ctx.actor.get_username(), count__gt=0).first()


def support_counters(ctx: OperationContext) -> list[dict]:
    """The bell's row of what support answered the person, if anything is unread and their session can open it."""
    row = _unread(ctx) if session_account(ctx) else None
    return [bell.notice("base.support_replies", bell.SUPPORT_REPLIES, {"count": row.count})] if row else []


def support_notices(ctx: OperationContext) -> tuple[list[dict], list[str]]:
    """What the person's device is told of support, the last answer unread, and the notice it hears it by."""
    if session_account(ctx) is None:
        return [], []
    row = _unread(ctx)
    if row is None:
        return [], [NOTICE]
    answer = {
        "id": row.last_message_id,
        "at": row.last_message_at.isoformat(),
        "author_name": row.author_name,
        "preview": row.preview,
    }
    told = home.device_notices.told(NOTICE, "base", home.device_notices.SUPPORT_REPLY, answer)
    return [told] if told else [], [NOTICE]


# Not an assistant tool: the Support screen's own.
@operation(
    "base.support.messages",
    kind="query",
    permission=VIEW_HOME,
    input=SupportMessagesIn,
    output=SupportMessagesOut,
    not_for_models="system",
    # It waits on erplora.com, as every read of the conversation: no transaction holds the hub's connection meanwhile.
    database=False,
)
def support_messages(ctx: OperationContext, data: SupportMessagesIn) -> SupportMessagesOut:
    """The person's conversation with ERPlora's support, the latest messages from the oldest to the newest. The same on
    erplora.com and in all their businesses; older ones with before."""
    before = {"before": str(data.before) if data.before else None}
    return support_chat.answered(ctx, support_chat.MESSAGES, before, SupportMessagesOut)


# Not an assistant tool: the bytes of a photo, a video or a file of the conversation, for its screen.
@operation(
    "base.support.attachment",
    kind="query",
    permission=VIEW_HOME,
    input=SupportAttachmentIn,
    output=SupportAttachmentFileOut,
    not_for_models="system",
    database=False,
)
def support_attachment(ctx: OperationContext, data: SupportAttachmentIn) -> dict:
    """One file of the person's conversation with support, in base64 to download; erplora.com checks it belongs to their
    account."""
    response = support_chat.ask(ctx, support_chat.ATTACHMENT, {"attachment_id": str(data.id)})
    return {
        "name": support_chat.file_name(response),
        "content_type": response.headers.get("Content-Type", "").split(";", 1)[0].strip().lower(),
        "content_base64": base64.b64encode(response.content).decode(),
    }


# Not an assistant tool: the count the menu shows and the open conversation follows.
@operation(
    "base.support.unread",
    kind="query",
    permission=VIEW_HOME,
    input=SupportUnreadIn,
    output=SupportUnreadOut,
    not_for_models="system",
)
def support_unread(ctx: OperationContext, data: SupportUnreadIn) -> dict:
    """How many answers of support the person has not read and which was the last; live, so an open conversation reads
    itself again when support answers."""
    support_chat.account_of(ctx)
    row = SupportUnread.objects.filter(person__username=ctx.actor.get_username()).first()
    return {
        "count": row.count if row else 0,
        "last_message_id": row.last_message_id if row else None,
        "last_message_at": row.last_message_at if row else None,
    }
