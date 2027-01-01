"""The billing records (``verifactu.record.*``): one sealed for an invoice, corrected or cancelled, sent now,
and reconciled with what the AEAT already holds."""


from django.utils.translation import gettext_lazy as _
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.verifactu import aeat, events
from apps.verifactu.models.records import Record
from apps.verifactu.queries.country import refuse_outside_spain
from apps.verifactu.queries.records import can_cancel, can_correct, find_invoice, find_record, summary
from apps.verifactu.queries.route import effective_environment
from apps.verifactu.schemas.contingency import TransmitOut
from apps.verifactu.schemas.records import (
    ReconcileOut,
    RecordCancelIn,
    RecordCorrectIn,
    RecordCreateIn,
    RecordCreateOut,
    RecordReconcileIn,
    RecordTransmitIn,
)

from .aeat_query import _query_aeat
from .sealing import _seal, _seal_alta
from .sending import _send
from .writes import TRANSMIT, _config, _event

CANNOT_CORRECT = _(
    "This record cannot be corrected: only the last record of a registration the AEAT rejected or accepted with errors can."
)
CANNOT_CANCEL = _(
    "This record cannot be cancelled: only a registration that reached (or will reach) the AEAT and has no cancellation can."
)
NOT_IN_QUEUE = _(
    "This record is not in the queue: it is already in the AEAT, or the AEAT rejected it."
)

CORRECT = "verifactu.correct_record"


@operation(
    "verifactu.record.create",
    kind="command",
    permission="verifactu.add_record",
    input=RecordCreateIn,
    output=RecordCreateOut,
    confirm=Confirm(check="verifactu.record.invoice"),
)
def create_record(ctx: OperationContext, data: RecordCreateIn) -> RecordCreateOut:
    """Seals the VeriFactu registration record of an issued invoice, by its id or its number: chained by its fingerprint
    and with its QR.

    It then waits in the queue to go to the AEAT. It also happens by itself when an invoice is issued; asking again
    answers the same record. In production it is refused while the business has no way to the AEAT, so the sale or
    invoice is not issued."""
    refuse_outside_spain(ctx)
    invoice = find_invoice(data.invoice_id, data.number)
    config = _config(lock=False)
    # A person (or an API key) issuing now is refused without a way to the AEAT; the platform's reaction to a
    # document already issued is not: its record is sealed and waits, as the old Hub let the relay deliver a chain
    # already open, rather than the document going undeclared.
    record, already = _seal_alta(
        ctx,
        config,
        invoice,
        environment=effective_environment(ctx, config),
        refuse_without_a_way=ctx.actor != "system",
    )
    return RecordCreateOut(record=summary(record), already=already)


@operation(
    "verifactu.record.correct",
    kind="command",
    permission=CORRECT,
    input=RecordCorrectIn,
    output=RecordCreateOut,
    confirm=Confirm(risk="high", check="verifactu.record.find"),
)
def correct_record(ctx: OperationContext, data: RecordCorrectIn) -> RecordCreateOut:
    """Corrects (subsanación) a registration the AEAT rejected or accepted with errors, by its id or its invoice's
    number, with a new record of the same invoice.

    The invoice is read again, the new record is marked as a correction and enters the queue; the old one is kept as
    it is. A wrong invoice is not corrected here: it is rectified in Invoicing."""
    refuse_outside_spain(ctx)
    target = find_record(data.record_id, data.invoice_number, lock=True)
    if not can_correct(target):
        raise Conflict(str(CANNOT_CORRECT), code="verifactu.cannot_correct")
    config = _config(lock=False)
    invoice = find_invoice(target.invoice_id, None)
    record, _already = _seal_alta(
        ctx, config, invoice, environment=target.environment, corrects=target
    )
    return RecordCreateOut(record=summary(record), already=False)


@operation(
    "verifactu.record.cancel",
    kind="command",
    permission=CORRECT,
    input=RecordCancelIn,
    output=RecordCreateOut,
    confirm=Confirm(risk="high", check="verifactu.record.find"),
)
def cancel_record(ctx: OperationContext, data: RecordCancelIn) -> RecordCreateOut:
    """Cancels the registration of an invoice issued by error, by the record's id or the invoice's number: a chained
    cancellation record is sealed and sent.

    It is a RegistroAnulacion, and its reason is required. A refund or a correction is never this but a rectifying
    invoice in Invoicing; the invoice itself stays in Invoicing."""
    refuse_outside_spain(ctx)
    target = find_record(data.record_id, data.invoice_number, lock=True)
    if target.record_type != Record.Type.ALTA:
        target = target.cancels or target
    if not can_cancel(target):
        raise Conflict(str(CANNOT_CANCEL), code="verifactu.cannot_cancel")
    config = _config(lock=False)
    record = Record(
        record_type=Record.Type.ANULACION,
        environment=target.environment,
        invoice=target.invoice,
        cancels=target,
        issuer_nif=target.issuer_nif,
        issuer_name=target.issuer_name,
        invoice_number=target.invoice_number,
        issue_date=target.issue_date,
        description=data.reason,
        # «Anulación por rechazo» (the AEAT's web service description, section 9.2.2): an earlier anulación of the
        # same registration was rejected.
        previous_rejection="S"
        if Record.objects.filter(cancels=target, status=Record.Status.REJECTED).exists()
        else "",
    )
    return RecordCreateOut(record=summary(_seal(ctx, config, record)), already=False)


@operation(
    "verifactu.record.transmit",
    kind="command",
    permission=TRANSMIT,
    input=RecordTransmitIn,
    output=TransmitOut,
    confirm=Confirm(risk="high", check="verifactu.record.find"),
)
def transmit_record(ctx: OperationContext, data: RecordTransmitIn) -> TransmitOut:
    """Sends a VeriFactu record to the AEAT now, by its id or its invoice's number, with the earlier pending ones of its
    chain, through ERPlora's gateway.

    It respects the AEAT's waiting time and never takes a record as accepted without the AEAT's answer; without the
    gateway it stays in the queue."""
    refuse_outside_spain(ctx)
    record = find_record(data.record_id, data.invoice_number)
    if record.status not in Record.UNSENT:
        raise Conflict(str(NOT_IN_QUEUE), code="verifactu.not_in_queue")
    return _send(ctx, only=record).out()


@operation(
    "verifactu.record.reconcile",
    kind="command",
    permission=TRANSMIT,
    input=RecordReconcileIn,
    output=ReconcileOut,
    confirm=Confirm(risk="high", check="verifactu.record.find"),
)
def reconcile_record(ctx: OperationContext, data: RecordReconcileIn) -> ReconcileOut:
    """Asks the AEAT, through ERPlora's gateway, whether it already holds a record of the queue, by its id or its
    invoice's number.

    Typically one sent without an answer. Only when the AEAT holds that very record (same fingerprint) does the
    record leave the queue as registered; otherwise nothing changes and it is sent again. Nothing the AEAT does not
    hold ever leaves the queue."""
    refuse_outside_spain(ctx)
    found = find_record(data.record_id, data.invoice_number)
    if found.status not in Record.UNSENT:
        raise Conflict(str(NOT_IN_QUEUE), code="verifactu.not_in_queue")
    config = _config(lock=False)
    # The AEAT files a record under the period of its invoice's issue date; it is asked before the row is locked,
    # so a pass of the queue never waits on the gateway.
    held = aeat.held_as(
        _query_aeat(
            ctx,
            config,
            found.issuer_nif,
            found.environment,
            found.issue_date.year,
            found.issue_date.month,
        ),
        found.issuer_nif,
        found.invoice_number,
        found.fingerprint,
    )
    record = find_record(found.id, None, lock=True)
    if held is None or record.status not in Record.UNSENT:
        return ReconcileOut(held=False, record=summary(record))
    record.status = held
    record.wait_reason = record.wait_detail = ""
    record.save(update_fields=["status", "wait_reason", "wait_detail", "updated_at"])
    notice = {
        "record_id": str(record.id),
        "invoice_number": record.invoice_number,
        "status": held,
        "environment": record.environment,
    }
    _event(
        ctx,
        held,
        "record_reconciled",
        notice,
        severity="warning" if held == Record.Status.ACCEPTED_WITH_ERRORS else "info",
        record=record,
        environment=record.environment,
    )
    record_event(ctx, events.RECORD_RECONCILED, notice)
    return ReconcileOut(held=True, record=summary(record))
