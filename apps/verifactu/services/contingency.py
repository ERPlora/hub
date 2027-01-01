"""The queue (``verifactu.contingency.*``): its pass now, as the scheduled task runs it while the queue has something
to send, and a record put out with the next one."""


from django.utils import timezone
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.verifactu import events
from apps.verifactu.models.audit import Event
from apps.verifactu.models.records import Record
from apps.verifactu.queries.records import find_record, summary
from apps.verifactu.schemas.contingency import ContingencyRetryIn, TransmitOut
from apps.verifactu.schemas.fields import NoInput
from apps.verifactu.schemas.records import RecordSummaryOut

from .answers import _Tally
from .dispatch import send_after_commit
from .records import NOT_IN_QUEUE
from .sending import _back_in_the_queue, _send, _unsent, chains_waiting, tell_pass
from .writes import TRANSMIT, _event


@operation(
    "verifactu.contingency.process",
    kind="command",
    permission=TRANSMIT,
    input=NoInput,
    output=TransmitOut,
    ai={
        "description": "Process the VeriFactu queue now: every chain whose turn has come goes to the AEAT in order, "
        "declared as late when it failed before. It is what the scheduled task does, at most every minute, while the "
        "queue has something to send.",
        "risk": "high",
        "asks": {
            "en": (
                "process the VeriFactu queue",
                "send everything due in the queue to the AEAT",
            ),
            "es": (
                "procesa la cola de envíos de VeriFactu",
                "despacha a Hacienda todo lo que toque de la contingencia",
            ),
        },
    },
)
def process_queue(ctx: OperationContext, data: NoInput) -> TransmitOut:
    """Processes the VeriFactu queue now: every chain whose turn has come goes to the AEAT in order, declared as late
    when it failed before.

    It is what the scheduled task does, at most every minute, while the queue has something to send. The answer
    counts what was sent, accepted, rejected and left waiting, or says why nothing could go."""
    if ctx.actor == "system":
        # The scheduled task: each chain is sent after this COMMIT, off the worker's loop, which waits for no gateway.
        for issuer_nif, environment in chains_waiting():
            send_after_commit(ctx, issuer_nif, environment)
        tally = _Tally()
        tally.waiting = _unsent().count()
    else:
        tally = _send(ctx)
        tell_pass(ctx, tally, asked=True)
    return tally.out()


@operation(
    "verifactu.contingency.retry",
    kind="command",
    permission=TRANSMIT,
    input=ContingencyRetryIn,
    output=RecordSummaryOut,
    ai={
        "description": "Put a record of the VeriFactu queue (by its id or its invoice's number) out with the next pass, "
        "with the earlier ones of its chain; its attempts are kept.",
        "risk": "high",
        "check": "verifactu.record.find",
        "asks": {
            "en": (
                "retry VeriFactu entry 12 on the next round",
                "push that stuck registration out of the queue sooner",
            ),
            "es": (
                "reintenta el registro 12 en la próxima pasada",
                "adelanta el envío del registro que espera en la cola",
            ),
        },
    },
)
def retry_record(ctx: OperationContext, data: ContingencyRetryIn) -> RecordSummaryOut:
    """Puts a record of the VeriFactu queue, by its id or its invoice's number, out with the next pass, with the earlier
    ones of its chain; its attempts are kept.

    It sends nothing now: verifactu.record.transmit sends at once."""
    record = find_record(data.record_id, data.invoice_number, lock=True)
    if record.status not in Record.UNSENT:
        raise Conflict(str(NOT_IN_QUEUE), code="verifactu.not_in_queue")
    now = timezone.now()
    earlier = _unsent(record.issuer_nif, record.environment).filter(
        sequence__lte=record.sequence
    )
    _back_in_the_queue(earlier)
    earlier.update(next_attempt_at=now)
    _event(
        ctx,
        Event.Kind.QUEUE_RETRIED,
        "queue_retried",
        {"invoice_number": record.invoice_number},
        record=record,
        environment=record.environment,
    )
    record_event(ctx, events.CONTINGENCY_RETRIED, {"record_id": str(record.id)})
    record.refresh_from_db()
    return summary(record)
