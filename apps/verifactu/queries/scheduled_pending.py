"""When the queue's pass has something to do: the ``pending`` its scheduled task declares in ``apps.py``.

It says the first time a pass of the queue (``verifactu.contingency.process``, ``services.turns.claim``) would act on
a chain, read from the same records and control rows the pass takes, or none when no pass would ever act by itself: the
scheduler (``base.scheduler``) then keeps the task without a next run and the worker leaves the business alone for it.

Per chain (issuer tax ID and environment), as the pass reads it: the records of its next sending. Led by a refusal of the
gateway, the chain goes out only after a change or a person's retry, and the pass only says that refusal on the records
sealed behind it, at once; otherwise the chain goes out once any of them is due. Either waits for the AEAT's time between
two sends and for the lease of a sending under way. What keeps a chain from leaving whatever its time (outside Spain, no
gateway, the route, an envelope the schema refuses) is not read here: the pass writes it on the records without moving
their time, so from that time on the task keeps coming every minute while it lasts.
"""

import datetime as dt

from django.db.models import Min
from live.context import OperationContext
from live.operations import operation

from apps.verifactu.envelope import MAX_RECORDS
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.records import Record
from apps.verifactu.schemas.fields import NoInput
from base.schemas.scheduler import PendingOut

#: Run only by the platform (the scheduler): no role holds it.
SYSTEM = "verifactu.system"
#: The wait the pass writes when the gateway refused a sending (``services.answers.GATEWAY_REFUSAL``).
GATEWAY_REFUSAL = "refused"


def _chain_at(issuer_nif: str, environment: str) -> dt.datetime | None:
    chain = Record.objects.filter(status__in=Record.UNSENT, issuer_nif=issuer_nif, environment=environment)
    head = chain.order_by("sequence").values("wait_reason", "wait_detail").first()
    if head["wait_reason"] == GATEWAY_REFUSAL:
        untold = chain.exclude(wait_reason=GATEWAY_REFUSAL, wait_detail=head["wait_detail"])
        at = untold.aggregate(at=Min("created_at"))["at"]
    else:
        at = chain.order_by("sequence")[:MAX_RECORDS].aggregate(at=Min("next_attempt_at"))["at"]
    if at is None:
        return None
    control = SendControl.objects.filter(issuer_nif=issuer_nif, environment=environment)
    waits = control.values_list("next_send_at", "sending_until").first() or ()
    return max([at, *filter(None, waits)])


@operation(
    "verifactu.contingency.next_pass",
    kind="query",
    permission=SYSTEM,
    input=NoInput,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the queue's pass first has a record to send or a wait to "
        "tell (verifactu.contingency.process); none when nothing waits or only what the gateway refused."
    },
)
def next_pass(ctx: OperationContext, data: NoInput) -> dict:
    chains = Record.objects.filter(status__in=Record.UNSENT).order_by().values_list("issuer_nif", "environment")
    times = [_chain_at(issuer_nif, environment) for issuer_nif, environment in chains.distinct()]
    return {"at": min((at for at in times if at is not None), default=None)}
