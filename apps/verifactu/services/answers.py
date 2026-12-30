"""What the gateway and the AEAT answered to one sending, kept on its records: each one's verdict, or why the sending
failed, once, and when the chain may send again (VERIFACTU-F15)."""

import datetime as dt
import hashlib
import uuid
from dataclasses import dataclass

from live.context import OperationContext
from live.outbox import record_event

from apps.verifactu import aeat, events, gateway
from apps.verifactu.models.audit import Event
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.records import Record, backoff, wait_reason_text
from apps.verifactu.schemas.contingency import TransmitOut
from apps.verifactu.schemas.sending import OutgoingOut

from .certificate_proof import note_answer
from .writes import _event

#: The wait of a record the gateway refused (409/413/422): it would be refused again as it is, so it never goes
#: out on a timer, only after a change (``sending._back_in_the_queue``) or by hand (``verifactu.record.transmit``).
GATEWAY_REFUSAL = "refused"


class _Tally:
    def __init__(self) -> None:
        self.chains = self.sent = self.accepted = self.accepted_with_errors = (
            self.rejected
        ) = self.waiting = 0
        self.reason = ""
        self.detail = ""
        self.changed = False

    def because(self, code: str, detail: str = "") -> None:
        """Why (some of) it did not reach the AEAT, said to whoever asked: never told as a success."""
        self.reason, self.detail = code, detail

    def out(self) -> TransmitOut:
        return TransmitOut(
            chains=self.chains,
            sent=self.sent,
            accepted=self.accepted,
            accepted_with_errors=self.accepted_with_errors,
            rejected=self.rejected,
            waiting=self.waiting,
            reason=self.reason,
            message=wait_reason_text(self.reason, self.detail) if self.reason else "",
        )


@dataclass(frozen=True)
class Shipment:
    """What one sending carries: its chain's control row, its records in order and what the gateway is handed."""

    control: SendControl
    batch: list[Record]
    outgoing: OutgoingOut


@dataclass(frozen=True)
class _Failure:
    """Why a sending settled none of its records."""

    code: str
    detail: str
    #: The records' status, when it changes: «sent» once the request may have reached the AEAT.
    status: str | None = None
    severity: str = "warning"


def _failed(ctx: OperationContext, shipment: Shipment, failure: _Failure, tally: _Tally) -> None:
    batch, now = shipment.batch, shipment.outgoing.started_at
    for record in batch:
        record.attempts += 1
        record.next_attempt_at = now + backoff(record.attempts)
        record.wait_reason = failure.code
        record.wait_detail = failure.detail[:500]
        if failure.status:
            record.status = failure.status
    _event(
        ctx,
        Event.Kind.DEFERRED,
        "deferred",
        {"count": len(batch), "reason": failure.code, "detail": failure.detail},
        severity=failure.severity,
        record=batch[0] if len(batch) == 1 else None,
        environment=batch[0].environment,
    )
    tally.because(failure.code, failure.detail)
    tally.waiting += len(batch)


def _verdicts(ctx, batch, answer: aeat.SubmissionAnswer, now, tally: _Tally) -> None:
    """Each record of ``batch`` takes the AEAT's verdict on it; one the answer does not name stays «sent»."""
    lines_of: dict[tuple[str, str], list[aeat.LineVerdict]] = {}
    for line in answer.lines:
        lines_of.setdefault((line.operation.lower(), line.number), []).append(line)
    accepted = []
    for record in batch:
        found = lines_of.get((record.record_type, record.invoice_number))
        if not found:
            record.status = Record.Status.SENT
            record.attempts += 1
            record.next_attempt_at = now + backoff(record.attempts)
            record.wait_reason = "unknown"
            continue
        line = found.pop(0)
        record.status = line.status
        record.aeat_code = line.code[:16]
        record.aeat_message = line.message[:1000]
        record.wait_reason = record.wait_detail = ""
        if line.status in Record.IN_AEAT:
            record.csv = answer.csv[:64]
        notice = {
            "record_id": str(record.id),
            "invoice_number": record.invoice_number,
            "status": line.status,
            "code": line.code,
            "message": line.message,
            "environment": record.environment,
        }
        if line.status == Record.Status.ACCEPTED:
            tally.accepted += 1
            accepted.append(record)
        elif line.status == Record.Status.ACCEPTED_WITH_ERRORS:
            tally.accepted_with_errors += 1
            _event(
                ctx,
                Event.Kind.ACCEPTED_WITH_ERRORS,
                "accepted_with_errors",
                notice,
                severity="warning",
                record=record,
                environment=record.environment,
            )
            record_event(ctx, events.RECORD_ACCEPTED_WITH_ERRORS, notice)
        else:
            tally.rejected += 1
            _event(
                ctx,
                Event.Kind.FAILED,
                "rejected",
                notice,
                severity="error",
                record=record,
                environment=record.environment,
            )
            record_event(ctx, events.RECORD_REJECTED, notice)
    if accepted:
        _event(
            ctx,
            Event.Kind.ACCEPTED,
            "accepted",
            {
                "count": len(accepted),
                "csv": answer.csv,
                "environment": accepted[0].environment,
            },
            record=accepted[0] if len(accepted) == 1 else None,
            environment=accepted[0].environment,
        )


def _unanswered(reply: gateway.Reply) -> _Failure:
    """Why the AEAT's answer did not come back."""
    if reply.kind == gateway.REFUSED:
        return _Failure(GATEWAY_REFUSAL, f"{reply.code}: {reply.message}")
    if reply.kind == gateway.UNKNOWN:
        return _Failure("unknown", reply.message, status=Record.Status.SENT)
    return _Failure("unreachable", reply.message)


def _read(reply: gateway.Reply) -> tuple[aeat.SubmissionAnswer | None, _Failure | None]:
    """The AEAT's answer inside ``reply``, and why the sending failed as a whole, if it did."""
    if reply.kind != gateway.ANSWERED:
        return None, _unanswered(reply)
    try:
        answer = aeat.parse_submission(reply.aeat_body)
    except aeat.UnreadableAnswer as error:
        if reply.aeat_status == 200:
            return None, _Failure("unknown", str(error), status=Record.Status.SENT)
        return None, _Failure("unreachable", f"AEAT HTTP {reply.aeat_status}")
    if not answer.fault_code:
        return answer, None
    # A fault refuses the SENDING, not its records: the AEAT evaluated none of them, so none is «rejected» (a
    # correction of a record it never saw would carry a wrong RechazoPrevio). They wait with the attempt spent; a
    # permanent fault (4102/4104/4116) is told as critical, since sending it again unchanged will not help.
    severity = "critical" if answer.permanent_fault else "warning"
    return answer, _Failure("aeat_fault", f"{answer.fault_code}: {answer.fault_message}", severity=severity)


def settle(ctx: OperationContext, shipment: Shipment, reply: gateway.Reply, tally: _Tally) -> None:
    """Keep ``reply`` on the records and the chain of ``shipment``, whose turn ends."""
    control, batch, outgoing = shipment.control, shipment.batch, shipment.outgoing
    note_answer(ctx, outgoing.environment, reply, outgoing.certificate)
    transmission = uuid.uuid7()
    digest = hashlib.sha256(outgoing.envelope.encode("utf-8")).hexdigest()
    for record in batch:
        record.transmitted_at = outgoing.started_at
        record.transmission_id = transmission
        record.envelope_digest = digest
        record.incident = outgoing.incident
    tally.changed = True
    if reply.kind in (gateway.ANSWERED, gateway.UNKNOWN):
        # It reached (or may have reached) the AEAT; a refusal of the gateway or no connection never left.
        tally.chains += 1
        tally.sent += len(batch)
    answer, failure = _read(reply)
    if failure is not None:
        _failed(ctx, shipment, failure, tally)
    else:
        _verdicts(ctx, batch, answer, outgoing.started_at, tally)
        tally.waiting += sum(record.status in Record.UNSENT for record in batch)
    if answer is not None and answer.wait_seconds is not None:
        control.wait_seconds = answer.wait_seconds
        control.next_send_at = outgoing.started_at + dt.timedelta(seconds=answer.wait_seconds)
    control.last_sent_at = outgoing.started_at
    control.sending_id = control.sending_until = None
    control.save()
    Record.objects.bulk_update(
        batch,
        [
            "status",
            "attempts",
            "next_attempt_at",
            "wait_reason",
            "wait_detail",
            "transmitted_at",
            "transmission_id",
            "envelope_digest",
            "incident",
            "csv",
            "aeat_code",
            "aeat_message",
            "updated_at",
        ],
    )
    record_event(
        ctx,
        events.RECORD_TRANSMITTED,
        {
            "record_ids": [str(record.id) for record in batch],
            "transmission_id": str(transmission),
            "environment": outgoing.environment,
        },
    )
