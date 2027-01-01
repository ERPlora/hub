"""When the accounts are read (EMAIL_INBOX-F05, F03): the worker's task, the outcome of a reading and opening the inbox.

``email_inbox.account.sync`` is the worker's task (``apps.py``): it claims the accounts due in a short transaction and
hands each to ``read`` after its COMMIT (``base.outbound``), which talks to the server with no transaction open. The
reading's outcome (``email_inbox.account.record_sync``) leaves the account connected and due again in five minutes,
waiting for its password to be corrected, or due again with the time its server stopped answering; when the
platform's own application at the provider was refused, only due again, as it was.
``email_inbox.account.refresh``, opening the inbox, brings the reading of one's accounts forward to now.
"""

from django.db.models import Q
from django.utils import timezone
from live.context import OperationContext
from live.operations import add_pending_event, operation
from live.outbox import record_event

from apps.email_inbox import events
from apps.email_inbox.models import Account
from apps.email_inbox.queries.access import accounts_of
from apps.email_inbox.queries.sync import READ_EVERY, READING_HOLD, RECEIVE
from apps.email_inbox.schemas.sync import RecordSyncIn, RecordSyncOut, RefreshIn, RefreshOut, SyncIn, SyncOut
from base import outbound

from .reading import read

#: How many accounts one run of the task hands over; the next minute takes the rest.
SYNC_BATCH = 20
#: The notice opening the inbox sends: the worker hears it and visits the business now. No live query listens to it.
READING_ASKED = "email_inbox.account.reading_asked"


@operation(
    "email_inbox.account.sync",
    kind="command",
    permission=RECEIVE,
    input=SyncIn,
    output=SyncOut,
    ai={
        "description": "Not an assistant tool: the worker's task that reads the accounts due, each after its COMMIT, "
        "with no transaction open while the mail server answers.",
        "risk": "high",
    },
)
def sync(ctx: OperationContext, data: SyncIn) -> dict:
    now = timezone.now()
    due = list(
        Account.objects.select_for_update(skip_locked=True)
        .filter(sync_due_at__lte=now)
        .filter(Q(sync_claimed_until__isnull=True) | Q(sync_claimed_until__lte=now))
        .order_by("sync_due_at", "id")[:SYNC_BATCH]
    )
    for account in due:
        account.sync_claimed_until = now + READING_HOLD
        account.save(update_fields=["sync_claimed_until", "updated_at"])
        outbound.after_commit(read, ctx.scope, account.id)
    return {"accounts": len(due)}


@operation(
    "email_inbox.account.record_sync",
    kind="command",
    permission=RECEIVE,
    input=RecordSyncIn,
    output=RecordSyncOut,
    ai={
        "description": "Not an assistant tool: records how the reading of an account went and when it is read again.",
        "risk": "high",
    },
)
def record_sync(ctx: OperationContext, data: RecordSyncIn) -> dict:
    account = Account.objects.select_for_update().filter(pk=data.account_id).first()
    if account is None:
        return {"status": None}
    now = timezone.now()
    account.sync_claimed_until = None
    if data.outcome == "application_refused":
        account.sync_due_at = now + READ_EVERY
    elif data.outcome == "read":
        account.status, account.status_message = Account.Status.CONNECTED, ""
        account.synced_at, account.unreachable_since = now, None
        account.sync_due_at = now + READ_EVERY
    elif data.outcome == "password_rejected":
        account.status, account.status_message = Account.Status.PASSWORD_REJECTED, data.message
        account.failed_at, account.sync_due_at = now, None
    else:
        account.status, account.status_message = Account.Status.UNREACHABLE, data.message
        account.failed_at, account.sync_due_at = now, now + READ_EVERY
        account.unreachable_since = account.unreachable_since or now
    account.save()
    record_event(ctx, events.ACCOUNT_SYNCED, {"id": str(account.id)})
    return {"status": account.status}


# Not an assistant tool: opening the inbox is what asks for it.
@operation(
    "email_inbox.account.refresh",
    kind="command",
    permission="email_inbox.view",
    input=RefreshIn,
    output=RefreshOut,
    repeatable=True,
    ai={
        "description": "Not an assistant tool: opening the inbox reads now the accounts of whoever opens it.",
        "risk": "high",
    },
)
def refresh(ctx: OperationContext, data: RefreshIn) -> dict:
    """Reads now the email accounts of the caller whose next reading was still to come, instead of at their time.

    Opening the inbox calls it; an account being read already is left as it is.
    """
    now = timezone.now()
    waiting = accounts_of(ctx).filter(sync_due_at__gt=now).filter(
        Q(sync_claimed_until__isnull=True) | Q(sync_claimed_until__lte=now)
    )
    brought = waiting.update(sync_due_at=now, updated_at=now)
    if brought:
        add_pending_event(READING_ASKED)
    return {"accounts": brought}
