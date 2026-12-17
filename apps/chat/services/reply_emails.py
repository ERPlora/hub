"""The email of each answer of the team to the customer (CHAT-F10), and the one with the conversation's link for whoever
wrote in it with its email and no key (CHAT-F11), which goes with that message of the customer's. A message leaves its
email waiting in its own transaction; after the COMMIT, in a thread of the process's own (``base.outbound``), its
delivery takes it for a while, gives its connection back, hands it to the mail server and keeps how it ended. One the
mail server could not take is tried again by the task of every minute, as the same email, until it leaves or it has
been tried ``TRIES`` times; an address that takes no mail is not tried again."""

from uuid import UUID

from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.operations import INTERNAL, get, operation

from apps.chat.mail import LEASE, hand_over
from apps.chat.models import Conversation, Message
from apps.chat.queries.conversations import RECEIVE
from apps.chat.queries.reply_emails import RETRY, TRIES, claimable, due, letter_of, next_try
from apps.chat.schemas import NoIn
from apps.chat.schemas.reply_emails import MessageRef, ReplyClaimOut, ReplyRecordIn, ReplyRecordOut, ReplyRunOut
from base import business_mail, outbound
from base.operations import is_demo_hub

#: How many answers one run hands over.
RUN_BATCH = 50

Status = Message.EmailStatus


def queue(ctx: OperationContext, conversation: Conversation, message: Message) -> bool:
    """Leave the email of ``message`` waiting, to leave after the COMMIT; none when its customer stopped the emails, or in
    a demo, where anybody may write any address on its page. Whether it waits."""
    if conversation.unsubscribed_at is not None or is_demo_hub(ctx.scope):
        return False
    message.email_status, message.email_due_at = Status.QUEUED, timezone.now() + RETRY
    message.save(update_fields=["email_status", "email_due_at"])
    outbound.after_commit(deliver, ctx.scope, message.id)
    return True


# Not an assistant tool: the scheduled task of every minute.
@operation("chat.reply_email.run", kind="command", permission=RECEIVE, input=NoIn, output=ReplyRunOut, ai=INTERNAL)
def run_reply_emails(ctx: OperationContext, data: NoIn) -> dict:
    rows = due(timezone.now()).select_for_update(skip_locked=True).order_by("email_due_at", "id")
    taken = list(rows.values_list("id", flat=True)[:RUN_BATCH])
    for message_id in taken:
        outbound.after_commit(deliver, ctx.scope, message_id)
    return {"queued": len(taken)}


def deliver(scope: Scope, message_id: UUID) -> None:
    """Email the answer ``message_id`` if no other delivery holds it; how it ended is always kept."""
    system = system_context(scope)
    claimed = get("chat.reply_email.claim")(system, MessageRef(message_id=message_id))
    if not claimed.claimed:
        return
    failure = business_mail.UNAVAILABLE
    try:
        failure = hand_over([claimed.letter]).get(claimed.letter.key, "")
    finally:
        get("chat.reply_email.record")(system, ReplyRecordIn(message_id=message_id, failure=failure))


# Not an assistant tool: each delivery of an answer's email.
@operation(
    "chat.reply_email.claim", kind="command", permission=RECEIVE, input=MessageRef, output=ReplyClaimOut, ai=INTERNAL
)
def claim(ctx: OperationContext, data: MessageRef) -> dict:
    now = timezone.now()
    rows = Message.objects.select_related("conversation").select_for_update(of=("self",), skip_locked=True)
    row = rows.filter(claimable(now), pk=data.message_id).first()
    if row is None:
        return {"claimed": False}
    row.email_status, row.email_due_at, row.email_tries = Status.SENDING, now + LEASE, row.email_tries + 1
    row.save(update_fields=["email_status", "email_due_at", "email_tries"])
    return {"claimed": True, "letter": letter_of(ctx, row)}


# Not an assistant tool: each delivery of an answer's email.
@operation(
    "chat.reply_email.record",
    kind="command",
    permission=RECEIVE,
    input=ReplyRecordIn,
    output=ReplyRecordOut,
    ai=INTERNAL,
)
def record(ctx: OperationContext, data: ReplyRecordIn) -> dict:
    row = Message.objects.select_for_update().filter(pk=data.message_id, email_status=Status.SENDING).first()
    if row is None:
        return {"status": None}
    if data.failure == business_mail.UNAVAILABLE and row.email_tries < TRIES:
        row.email_status, row.email_due_at = Status.QUEUED, next_try(row.email_tries, timezone.now())
    else:
        row.email_status, row.email_due_at = Status.FAILED if data.failure else Status.SENT, None
    row.save(update_fields=["email_status", "email_due_at"])
    return {"status": row.email_status}
