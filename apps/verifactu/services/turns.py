"""The turn of a chain (``verifactu.sending.*``): a sending takes it for a while, commits, waits for the gateway and keeps
the answer if the turn is still its own. A turn nobody gave back (its process died) ends by itself, and the scheduled
pass sends the chain again."""

import datetime as dt
import logging
import uuid

from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.verifactu import gateway
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.records import Record
from apps.verifactu.queries.scheduled_pending import SYSTEM
from apps.verifactu.schemas.contingency import TransmitOut
from apps.verifactu.schemas.sending import AnsweredIn, ChainIn, ClaimOut

from .answers import Shipment, _Tally, settle
from .sending import _unsent, closed, prepare, tell_pass
from .writes import _config

logger = logging.getLogger(__name__)

#: How long a sending has its chain: the longest call to the gateway, and a minute to keep its answer.
LEASE = dt.timedelta(seconds=gateway.LONGEST_WAIT_SECONDS + 60)


@operation(
    "verifactu.sending.claim", kind="command", permission=SYSTEM, input=ChainIn, output=ClaimOut, ai=INTERNAL
)
def claim(ctx: OperationContext, data: ChainIn) -> ClaimOut:
    """What to hand the gateway of the chain now, its turn taken; nothing when it cannot leave or is not due."""
    tally = _Tally()
    config = _config(lock=False)
    records = _unsent(data.issuer_nif, data.environment)
    shipment = None
    if not closed(ctx, records, data.environment, tally, strict=False):
        shipment = prepare(ctx, config, (data.issuer_nif, data.environment), tally, strict=False)
    if shipment is None:
        tell_pass(ctx, tally)
        return ClaimOut(outgoing=None)
    control = shipment.control
    control.sending_id, control.sending_until = uuid.uuid7(), timezone.now() + LEASE
    control.save(update_fields=["sending_id", "sending_until"])
    return ClaimOut(outgoing=shipment.outgoing.model_copy(update={"sending_id": control.sending_id}))


@operation(
    "verifactu.sending.record", kind="command", permission=SYSTEM, input=AnsweredIn, output=TransmitOut, ai=INTERNAL
)
def record(ctx: OperationContext, data: AnsweredIn) -> TransmitOut:
    """Keep what the gateway answered, if the turn is still this sending's: another one's answer says how it ended."""
    tally, outgoing = _Tally(), data.outgoing
    control = SendControl.objects.select_for_update().filter(sending_id=outgoing.sending_id).first()
    if control is None:
        logger.warning(
            "verifactu: the answer to sending %s came once its turn was over (%s); the chain was sent again.",
            outgoing.sending_id,
            data.reply.kind,
        )
        return tally.out()
    rows = Record.objects.filter(pk__in=outgoing.record_ids, status__in=Record.UNSENT)
    batch = list(rows.select_for_update().order_by("sequence"))
    if batch:
        settle(ctx, Shipment(control, batch, outgoing), data.reply, tally)
    else:  # the AEAT was found to hold them all meanwhile (``verifactu.record.reconcile``)
        control.sending_id = control.sending_until = None
        control.save(update_fields=["sending_id", "sending_until"])
    tell_pass(ctx, tally)
    return tally.out()
