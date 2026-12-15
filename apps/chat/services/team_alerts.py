"""The email to the team when nobody reads a customer's message in 5 minutes (CHAT-F15). Each run of the task hands over
the conversations due; after the COMMIT, in a thread of the process's own (``base.outbound``), each delivery takes its
conversation for a while, gives its connection back, hands one email per person to the mail server and keeps that the
team was told. When the mail server could not take one, the next run sends them again as the same emails, which a
mailbox that already got one shows once."""

from uuid import UUID

from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.operations import INTERNAL, get, operation

from apps.chat.models import Conversation
from apps.chat.queries.conversations import RECEIVE
from apps.chat.queries.team_alerts import LEASE, alert_letters, due
from apps.chat.schemas import ConversationRef, NoIn
from apps.chat.schemas.reply_emails import RunOut
from apps.chat.schemas.team_alerts import AlertClaimOut, AlertRecordIn, AlertRecordOut
from base import business_mail, outbound

#: How many conversations one run hands over.
RUN_BATCH = 50


# Not an assistant tool: the scheduled task of every minute.
@operation("chat.team_alert.run", kind="command", permission=RECEIVE, input=NoIn, output=RunOut, ai=INTERNAL)
def run_team_alerts(ctx: OperationContext, data: NoIn) -> dict:
    rows = due(timezone.now()).select_for_update(of=("self",), skip_locked=True).order_by("unread_since", "id")
    taken = list(rows.values_list("id", flat=True)[:RUN_BATCH])
    for conversation_id in taken:
        outbound.after_commit(deliver, ctx.scope, conversation_id)
    return {"queued": len(taken)}


def deliver(scope: Scope, conversation_id: UUID) -> None:
    """Tell the team of a conversation no other delivery holds; whether it was told is always kept."""
    system = system_context(scope)
    claimed = get("chat.team_alert.claim")(system, ConversationRef(conversation_id=conversation_id))
    if not claimed.claimed:
        return
    told = False
    try:
        told = _handed_over(claimed)
    finally:
        unread_since = claimed.unread_since if told else None
        get("chat.team_alert.record")(system, AlertRecordIn(conversation_id=conversation_id, unread_since=unread_since))


def _handed_over(claimed: AlertClaimOut) -> bool:
    """Whether every email left; an address that takes no mail would refuse it again, and counts as told."""
    outbound.release()  # the mail server is waited for with no connection held
    told = True
    for letter in claimed.letters:
        try:
            business_mail.send(business_mail.Letter(**letter.dict()))
        except business_mail.NotSent as failure:
            told = told and failure.code == business_mail.REFUSED
    return told


# Not an assistant tool: each delivery of the task.
@operation(
    "chat.team_alert.claim",
    kind="command",
    permission=RECEIVE,
    input=ConversationRef,
    output=AlertClaimOut,
    ai=INTERNAL,
)
def claim(ctx: OperationContext, data: ConversationRef) -> dict:
    now = timezone.now()
    rows = due(now).select_related("customer").select_for_update(of=("self",), skip_locked=True)
    row = rows.filter(pk=data.conversation_id).first()
    if row is None:
        return {"claimed": False}
    row.alert_claimed_until = now + LEASE
    row.save(update_fields=["alert_claimed_until"])
    return {"claimed": True, "letters": alert_letters(ctx, row), "unread_since": row.unread_since}


# Not an assistant tool: each delivery of the task.
@operation(
    "chat.team_alert.record",
    kind="command",
    permission=RECEIVE,
    input=AlertRecordIn,
    output=AlertRecordOut,
    ai=INTERNAL,
)
def record(ctx: OperationContext, data: AlertRecordIn) -> dict:
    row = Conversation.objects.select_for_update().filter(pk=data.conversation_id).first()
    if row is None:
        return {"alerted_at": None}
    # Read while its emails left, the conversation waits for its next unread message to tell the team again.
    if data.unread_since is not None and row.unread_since == data.unread_since:
        row.team_alerted_at = timezone.now()
    row.alert_claimed_until = None
    row.save(update_fields=["team_alerted_at", "alert_claimed_until"])
    return {"alerted_at": row.team_alerted_at}
