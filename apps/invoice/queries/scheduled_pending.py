"""When the emails left half-way have something to do: the ``pending`` the resume task declares in ``apps.py``.

It says the first time an email asked for has waited for its delivery longer than ``QUEUED_AT_MOST``, or one being sent
has been on its way longer than ``SENDING_AT_MOST``, read from the same emails ``invoice.email.resume`` takes; none
when every email has ended: the scheduler (``base.scheduler``) then keeps the task without a next run and the worker
leaves the business alone for it.
"""

import datetime as dt

from django.db.models import Min
from live.context import OperationContext
from live.operations import operation

from apps.invoice.models import InvoiceEmail
from apps.invoice.schemas.emails import EmailResumeIn
from base.schemas.scheduler import PendingOut

from .emails import DELIVER, QUEUED_AT_MOST, SENDING_AT_MOST


def _stuck_at(status: str, waits: dt.timedelta) -> dt.datetime | None:
    first = InvoiceEmail.objects.filter(status=status).aggregate(at=Min("status_at"))["at"]
    return None if first is None else first + waits


@operation(
    "invoice.email.next_resume",
    kind="query",
    permission=DELIVER,
    input=EmailResumeIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first email nobody took, or one that stopped while it "
        "was sent, is due to be resumed (invoice.email.resume); none when every email has ended."
    },
)
def next_resume(ctx: OperationContext, data: EmailResumeIn) -> dict:
    stuck = (
        _stuck_at(InvoiceEmail.Status.QUEUED, QUEUED_AT_MOST),
        _stuck_at(InvoiceEmail.Status.SENDING, SENDING_AT_MOST),
    )
    return {"at": min((at for at in stuck if at is not None), default=None)}
