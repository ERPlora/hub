"""The email to the customer with the answers the chat page has not shown (CHAT-F10). Each run of the task hands over the
conversations due; after the COMMIT, in a thread of the process's own (``base.outbound``), each delivery takes its
conversation for a while, gives its connection back, hands the email to the mail server and keeps up to which answer it
carried. An email that did not leave is tried again by the next run, as the same email."""

import datetime as dt
from uuid import UUID

from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.operations import INTERNAL, get, operation

from apps.chat.models import Conversation
from apps.chat.queries.conversations import RECEIVE
from apps.chat.queries.reply_emails import LEASE, due, reply_letter
from apps.chat.schemas import ConversationRef, NoIn
from apps.chat.schemas.reply_emails import ReplyClaimOut, ReplyRecordIn, ReplyRecordOut, RunOut
from base import business_mail, outbound

#: How many conversations one run hands over.
RUN_BATCH = 50


# Not an assistant tool: the scheduled task of every minute.
@operation("chat.reply_email.run", kind="command", permission=RECEIVE, input=NoIn, output=RunOut, ai=INTERNAL)
def run_reply_emails(ctx: OperationContext, data: NoIn) -> dict:
    rows = due(ctx, timezone.now()).select_for_update(of=("self",), skip_locked=True).order_by("first_unseen", "id")
    taken = list(rows.values_list("id", flat=True)[:RUN_BATCH])
    for conversation_id in taken:
        outbound.after_commit(deliver, ctx.scope, conversation_id)
    return {"queued": len(taken)}


def deliver(scope: Scope, conversation_id: UUID) -> None:
    """Send the email of a conversation no other delivery holds; how far it went is always kept."""
    system = system_context(scope)
    claimed = get("chat.reply_email.claim")(system, ConversationRef(conversation_id=conversation_id))
    if not claimed.claimed:
        return
    until = None
    try:
        until = _handed_over(claimed)
    finally:
        get("chat.reply_email.record")(system, ReplyRecordIn(conversation_id=conversation_id, until=until))


def _handed_over(claimed: ReplyClaimOut) -> dt.datetime | None:
    """Up to which answer the email carried once the mail server took it; none when it is to be sent again."""
    letter = business_mail.Letter(**claimed.letter.dict())
    outbound.release()  # the mail server is waited for with no connection held
    try:
        business_mail.send(letter)
    except business_mail.NotSent as failure:
        # An address that takes no mail would refuse it again: there is nothing more to send.
        return claimed.until if failure.code == business_mail.REFUSED else None
    return claimed.until


# Not an assistant tool: each delivery of the task.
@operation(
    "chat.reply_email.claim",
    kind="command",
    permission=RECEIVE,
    input=ConversationRef,
    output=ReplyClaimOut,
    ai=INTERNAL,
)
def claim(ctx: OperationContext, data: ConversationRef) -> dict:
    now = timezone.now()
    row = due(ctx, now).select_for_update(of=("self",), skip_locked=True).filter(pk=data.conversation_id).first()
    if row is None:
        return {"claimed": False}
    letter, until = reply_letter(ctx, row)
    row.email_claimed_until = now + LEASE
    row.save(update_fields=["email_claimed_until"])
    return {"claimed": True, "letter": letter, "until": until}


# Not an assistant tool: each delivery of the task.
@operation(
    "chat.reply_email.record",
    kind="command",
    permission=RECEIVE,
    input=ReplyRecordIn,
    output=ReplyRecordOut,
    ai=INTERNAL,
)
def record(ctx: OperationContext, data: ReplyRecordIn) -> dict:
    row = Conversation.objects.select_for_update().filter(pk=data.conversation_id).first()
    if row is None:
        return {"emailed_until": None}
    if data.until is not None and (row.customer_emailed_until is None or data.until > row.customer_emailed_until):
        row.customer_emailed_until = data.until
    row.email_claimed_until = None
    row.save(update_fields=["customer_emailed_until", "email_claimed_until"])
    return {"emailed_until": row.customer_emailed_until}
