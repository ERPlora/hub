"""What the Hub still has to hand to the accounts' servers, and when the task that resumes it has something to do: the
``pending`` it declares in ``apps.py``.

An email has something to hand over while its ``next_attempt_at`` is set: a reply or a new email to send, the copy of
one sent to keep in the sent folder, a chat's message to keep in the inbox. A delivery on its way holds the email until
its ``claimed_until``; an account whose password was rejected waits until it is corrected.
"""

import datetime as dt

from django.db.models import Min, QuerySet
from django.db.models.functions import Greatest
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.email_inbox.models import Account, Message
from apps.email_inbox.schemas.deliveries import ResumeIn
from base.schemas.scheduler import PendingOut

#: Only the system context (``*``) holds it: no role declares it.
RECEIVE = "email_inbox.receive"
#: How long a delivery may be on its way before another one takes it over (past the servers' 30 s per step).
LEASE = dt.timedelta(minutes=10)
#: The wait after the first try a server did not answer, doubled after each one, up to ``RETRY_MOST``.
RETRY_FIRST = dt.timedelta(minutes=5)
RETRY_MOST = dt.timedelta(hours=1)
#: A reply or a new email that has not left yet.
ON_ITS_WAY = (Message.Status.QUEUED, Message.Status.SENDING)

SEND, COPY, INBOX = "send", "copy", "inbox"


def retry_after(attempts: int) -> dt.timedelta:
    """How long to wait after the ``attempts``-th try a server did not answer."""
    return min(RETRY_FIRST * 2 ** max(attempts - 1, 0), RETRY_MOST)


def waiting() -> QuerySet[Message]:
    """The emails with something to hand over, of an account that may still talk to its servers."""
    return Message.objects.filter(next_attempt_at__isnull=False).exclude(
        account__status=Account.Status.PASSWORD_REJECTED
    )


def due(now: dt.datetime) -> QuerySet[Message]:
    """Those of ``waiting`` to hand over at ``now``: their time came and nobody is on them."""
    return waiting().filter(next_attempt_at__lte=now).exclude(claimed_until__gt=now)


def keeps_its_sent(account: Account) -> bool:
    """Whether the account's mailbox keeps by itself what is sent from it: Gmail and Microsoft do, and nothing is
    copied into their sent folder."""
    return account.is_gmail or account.transport == Account.Transport.GRAPH


def step_of(message: Message) -> str | None:
    """What ``message`` has to hand over: a chat's message, its copy in the inbox; one written here, itself until it
    left and then its copy in the sent folder."""
    if message.origin == Message.Origin.CHAT:
        return INBOX
    if message.origin != Message.Origin.HUB:
        return None
    if message.status in ON_ITS_WAY:
        return SEND
    return COPY if message.status == Message.Status.SENT else None


# Not an assistant tool: the scheduler asks it.
@operation(
    "email_inbox.delivery.next_resume",
    kind="query",
    permission=RECEIVE,
    input=ResumeIn,
    output=PendingOut,
    ai=INTERNAL,
)
def next_resume(ctx: OperationContext, data: ResumeIn) -> dict:
    """When the first email waiting is due (``email_inbox.delivery.resume``): its next try, or the end of the lease
    of a delivery on its way; none when nothing waits."""
    return waiting().aggregate(at=Min(Greatest("next_attempt_at", "claimed_until")))
