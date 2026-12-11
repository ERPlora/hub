"""When the accounts are read, and what the reading of one needs to know of the Hub's copy (EMAIL_INBOX-F05).

``email_inbox.account.next_sync`` is the ``pending`` of the worker's task (``apps.py``): the first account due, or
held until a reading on its way ends; none while no account is to be read (a password waiting to be corrected), so
the worker leaves the business alone. ``warning_of`` is what the inbox says of an account above its list.
"""

import datetime as dt
from uuid import UUID

from django.db.models import Min
from django.db.models.functions import Coalesce, Greatest
from live.context import OperationContext
from live.operations import operation

from apps.email_inbox.models import Account, Message
from apps.email_inbox.schemas.sync import SyncIn
from base.schemas.scheduler import PendingOut

#: The permission of what only the system runs (the reading, the deliveries, the reactions): no role holds it.
RECEIVE = "email_inbox.receive"
#: How long a server may go without answering before the inbox says so.
UNREACHABLE_WARNING_AFTER = dt.timedelta(hours=1)
#: How often an account is read in a business used this week.
READ_EVERY = dt.timedelta(minutes=5)
#: How long a reading holds its account: each batch it keeps holds it again, so only a reading that died lets it go.
READING_HOLD = dt.timedelta(minutes=10)
PASSWORD_REJECTED = "password_rejected"
UNREACHABLE = "unreachable"


@operation(
    "email_inbox.account.next_sync",
    kind="query",
    permission=RECEIVE,
    input=SyncIn,
    output=PendingOut,
    ai={
        "description": "Not an assistant tool: for the scheduler, when the first account is due to be read "
        "(email_inbox.account.sync); none when no account is to be read."
    },
)
def next_sync(ctx: OperationContext, data: SyncIn) -> dict:
    free_at = Greatest("sync_due_at", Coalesce("sync_claimed_until", "sync_due_at"))
    first = Account.objects.filter(sync_due_at__isnull=False).aggregate(at=Min(free_at))["at"]
    return {"at": first}


def warning_of(account: Account, now: dt.datetime) -> str | None:
    """What the inbox warns of ``account`` at ``now``: its password refused, or its server silent for over an hour."""
    if account.status == Account.Status.PASSWORD_REJECTED:
        return PASSWORD_REJECTED
    since = account.unreachable_since
    if since is not None and now - since > UNREACHABLE_WARNING_AFTER:
        return UNREACHABLE
    return None


def account_to_read(account_id: UUID) -> Account | None:
    """The account a reading after the task's COMMIT reads, with where each of its folders was left; ``None`` once
    disconnected."""
    return Account.objects.prefetch_related("folders").filter(pk=account_id).first()


def uids_held(account_id: UUID, folder: str, uidvalidity: int) -> set[int]:
    """The UIDs of the emails of ``folder`` the Hub keeps, read with ``uidvalidity``."""
    rows = Message.objects.filter(account_id=account_id, folder=folder, uidvalidity=uidvalidity, uid__isnull=False)
    return set(rows.values_list("uid", flat=True))


def remote_ids_held(account_id: UUID, folder: str) -> set[str]:
    """The ids at Microsoft of the emails of ``folder`` the Hub keeps."""
    rows = Message.objects.filter(account_id=account_id, folder=folder).exclude(remote_id="")
    return set(rows.values_list("remote_id", flat=True))
