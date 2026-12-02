"""What a delivery to erplora.com after the COMMIT may leave half-way, and when the resume task has something to do: the
``pending`` it declares in ``apps.py``.

It says the first time a message, a template or the deletion of a number or of a template has been on its way longer
than ``STUCK_AFTER``, read from the same rows ``whatsapp_inbox.delivery.resume`` takes; none when nothing is on its
way: the scheduler (``base.scheduler``) then keeps the task without a next run and the worker leaves the business alone
for it.
"""

import datetime as dt

from django.db.models import Min, QuerySet
from live.context import OperationContext
from live.operations import operation

from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.models.templates import Template
from apps.whatsapp_inbox.schemas.deliveries import ResumeIn
from base.schemas.scheduler import PendingOut

from .reads import RECEIVE

#: How long a delivery may be on its way before the worker hands it over again (gateway: 5 + 15 s).
STUCK_AFTER = dt.timedelta(minutes=2)
#: The messages still to be handed to erplora.com, or with no answer of it yet.
ON_ITS_WAY = (Message.Status.QUEUED, Message.Status.SENDING)
#: The templates still to be registered at Meta through erplora.com, or with no answer of it yet.
TEMPLATE_ON_ITS_WAY = (Template.SubmitState.QUEUED, Template.SubmitState.SENDING)


def _first(rows: QuerySet, field: str) -> dt.datetime | None:
    return rows.aggregate(at=Min(field))["at"]


@operation(
    "whatsapp_inbox.delivery.next_resume",
    kind="query",
    permission=RECEIVE,
    input=ResumeIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first message, erasure, template or template deletion "
        "left half-way is due to be handed to erplora.com again (whatsapp_inbox.delivery.resume); none when nothing "
        "is on its way."
    },
)
def next_resume(ctx: OperationContext, data: ResumeIn) -> dict:
    on_its_way = (
        _first(Message.objects.filter(origin=Message.Origin.HUB, status__in=ON_ITS_WAY), "status_at"),
        _first(Conversation.objects.filter(erase_status=Conversation.EraseStatus.PENDING), "erased_at"),
        _first(Template.objects.filter(submit_state__in=TEMPLATE_ON_ITS_WAY, deleted_at__isnull=True), "submit_at"),
        _first(Template.objects.filter(delete_state=Template.DeleteState.PENDING), "deleted_at"),
    )
    since = min((at for at in on_its_way if at is not None), default=None)
    return {"at": None if since is None else since + STUCK_AFTER}
