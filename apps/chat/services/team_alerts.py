"""The email to the team when nobody reads a customer's message in 5 minutes (CHAT-F15). Each run of the task hands over
the conversations due; after the COMMIT, in a thread of the process's own (``base.outbound``), each delivery takes its
conversation for a while, gives its connection back, hands one email per person to the mail server and keeps who got
it. When the mail server could not take some, the next run sends again only those, as the same emails, until every
person was told. A demo tells nobody."""

from uuid import UUID

from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.operations import INTERNAL, get, operation

from apps.chat.mail import LEASE, hand_over
from apps.chat.models import Conversation
from apps.chat.queries.conversations import RECEIVE
from apps.chat.queries.team_alerts import alert_letters, due
from apps.chat.schemas import ConversationRef, NoIn
from apps.chat.schemas.team_alerts import AlertClaimOut, AlertRecordIn, AlertRecordOut, RunOut
from base import business_mail, outbound
from base.operations import is_demo_hub

#: How many conversations one run hands over.
RUN_BATCH = 50


# Not an assistant tool: the scheduled task of every minute.
@operation("chat.team_alert.run", kind="command", permission=RECEIVE, input=NoIn, output=RunOut, ai=INTERNAL)
def run_team_alerts(ctx: OperationContext, data: NoIn) -> dict:
    if is_demo_hub(ctx.scope):
        return {"queued": 0}
    rows = due(timezone.now()).select_for_update(of=("self",), skip_locked=True).order_by("unread_since", "id")
    taken = list(rows.values_list("id", flat=True)[:RUN_BATCH])
    for conversation_id in taken:
        outbound.after_commit(deliver, ctx.scope, conversation_id)
    return {"queued": len(taken)}


def deliver(scope: Scope, conversation_id: UUID) -> None:
    """Tell the team of a conversation no other delivery holds; who got it is always kept."""
    system = system_context(scope)
    claimed = get("chat.team_alert.claim")(system, ConversationRef(conversation_id=conversation_id))
    if not claimed.claimed:
        return
    failures = {letter.key: business_mail.UNAVAILABLE for letter in claimed.letters}
    try:
        failures = hand_over(claimed.letters)
    finally:
        # An address that takes no mail would refuse it again: it counts as told.
        done = [letter.key for letter in claimed.letters if failures.get(letter.key) != business_mail.UNAVAILABLE]
        told = len(done) == len(claimed.letters)
        kept = AlertRecordIn(conversation_id=conversation_id, unread_since=claimed.unread_since, done=done, told=told)
        get("chat.team_alert.record")(system, kept)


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
    letters = [letter for letter in alert_letters(ctx, row) if str(letter["key"]) not in row.team_alert_keys]
    return {"claimed": True, "letters": letters, "unread_since": row.unread_since}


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
        _told(row, data)
    row.alert_claimed_until = None
    row.save(update_fields=["team_alerted_at", "team_alert_keys", "alert_claimed_until"])
    return {"alerted_at": row.team_alerted_at}


def _told(row: Conversation, data: AlertRecordIn) -> None:
    """Every person told, or who of them was, so that a try again skips them."""
    if data.told:
        row.team_alerted_at, row.team_alert_keys = timezone.now(), []
    else:
        row.team_alert_keys = sorted({*row.team_alert_keys, *(str(key) for key in data.done)})
