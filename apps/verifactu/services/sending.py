"""What goes out of the queue: per chain, whether its turn has come and why not, and its unsent records together in one
envelope. A person's sending (VERIFACTU-F21, F25) waits for its answer here, inside its operation; the others wait for
theirs outside any transaction (``dispatch``)."""

import datetime as dt
import logging

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.outbox import record_event

from base import operations as platform
from base.business import business_zone
from apps.verifactu import certificates, envelope, events, gateway, producer, xsd
from apps.verifactu.models.audit import Event
from apps.verifactu.models.chains import SendControl
from apps.verifactu.models.config import Config
from apps.verifactu.models.records import Record, wait_reason_text
from apps.verifactu.queries.country import OUTSIDE_SPAIN
from apps.verifactu.queries.route import (
    blockers,
    own_certificate_material,
    presenter,
    route_problem,
    sending_route,
    system_for,
)
from apps.verifactu.schemas.sending import OutgoingOut

from .answers import GATEWAY_REFUSAL, Shipment, _Tally, settle
from .dispatch import present
from .sealing import INVALID_RECORD, _build_xml
from .writes import _config, _event

logger = logging.getLogger(__name__)

SENDING = _("This chain is being sent right now: try again in a moment.")
AEAT_WAIT = _("The AEAT asked to wait: it goes out by itself at %(at)s.")
CANNOT_SEND = _(
    "It cannot be sent now: %(why)s. It stays in the queue and goes out as soon as it can."
)
#: How far behind its own clock the AEAT takes a record's FechaHoraHusoGenRegistro as current (error 2004 past it).
AEAT_CLOCK_MARGIN = dt.timedelta(seconds=240)
#: The oldest a record may be when its envelope is built and still reach the AEAT inside that margin, however long the
#: call to the gateway lasts.
ON_TIME = AEAT_CLOCK_MARGIN - dt.timedelta(seconds=gateway.LONGEST_WAIT_SECONDS)


def _mark(ctx: OperationContext, records, code: str, detail: str, tally: _Tally) -> int:
    """Records that wait for ``code`` say so (VERIFACTU-F17); a change is told once, not at every pass."""
    queryset = records.exclude(wait_reason=code, wait_detail=detail[:500])
    changed = queryset.update(wait_reason=code, wait_detail=detail[:500])
    if changed:
        tally.changed = True
        _event(
            ctx,
            Event.Kind.DEFERRED,
            "deferred",
            {"count": changed, "reason": code, "detail": detail},
            severity="warning",
        )
    return changed


def _outlast_the_gateway() -> None:
    """A call a person waits for is made inside its operation's transaction, whose locks keep every other sending of the
    chain out, and it can take longer than the cluster lets a transaction sit idle: without this, the cut comes first and
    what the AEAT answered is lost with the transaction. Said before every call, for that transaction only."""
    platform.allow_idle_wait(gateway.LONGEST_WAIT_SECONDS)


def _unsent(issuer_nif: str | None = None, environment: str | None = None):
    queryset = Record.objects.filter(status__in=Record.UNSENT)
    if issuer_nif is not None:
        queryset = queryset.filter(issuer_nif=issuer_nif, environment=environment)
    return queryset


def _back_in_the_queue(records=None) -> None:
    """What the gateway refused goes out with the next pass: a change that may cure it (the route, the own
    certificate, a new photo of the account) or a person's «Retry»."""
    records = _unsent() if records is None else records
    records.filter(wait_reason=GATEWAY_REFUSAL).update(
        wait_reason="", wait_detail="", next_attempt_at=timezone.now()
    )


def _held_back(ctx: OperationContext, records, code: str, tally: _Tally, *, strict: bool) -> None:
    """Nothing of ``records`` can leave for ``code`` (the server, the country, the route), told to a person who asked
    (``strict``) or on the records."""
    if strict:
        raise Conflict(str(CANNOT_SEND) % {"why": wait_reason_text(code)}, code=f"verifactu.{code}")
    tally.reason = code
    tally.waiting += records.count()
    _mark(ctx, records, code, "", tally)


def closed(ctx: OperationContext, records, environment: str, tally: _Tally, *, strict: bool) -> bool:
    """Whether nothing of ``environment`` may leave this business or this server, told as ``_held_back`` does."""
    for code in blockers(_config(lock=False), environment, ctx.scope):
        if code in (OUTSIDE_SPAIN, "gateway_unavailable"):
            _held_back(ctx, records, code, tally, strict=strict)
            return True
    return False


def _certificate(config: Config, environment: str, ctx: OperationContext) -> tuple[str, gateway.Certificate | None, str]:
    """The route of ``environment``, the certificate that travels on it and what it lacks to carry anything."""
    route = sending_route(config, environment, ctx.scope)
    problem = route_problem(config, environment, ctx.scope)
    if problem:
        return route, None, problem
    try:
        return route, own_certificate_material(route), ""
    except certificates.CertificateUnreadable:
        return route, None, "own_certificate_unreadable"


def _turn(issuer_nif: str, environment: str, now, *, strict: bool) -> SendControl | None:
    """The chain's control row, locked, when nobody is sending the chain and the AEAT's wait is over."""
    SendControl.objects.bulk_create(
        [SendControl(issuer_nif=issuer_nif, environment=environment)], ignore_conflicts=True
    )
    control = (
        SendControl.objects.select_for_update(skip_locked=True)
        .filter(issuer_nif=issuer_nif, environment=environment)
        .first()
    )
    if control is None or (control.sending_until and control.sending_until > now):
        if strict:
            raise Conflict(str(SENDING), code="verifactu.sending")
        return None
    if control.next_send_at and control.next_send_at > now:
        if strict:
            at = timezone.localtime(control.next_send_at, business_zone()).strftime("%H:%M:%S")
            raise Conflict(str(AEAT_WAIT) % {"at": at}, code="verifactu.aeat_wait")
        return None
    return control


def _due(ctx: OperationContext, batch: list[Record], now, tally: _Tally) -> bool:
    """Whether ``batch`` goes out by itself now: any of its records is due, so one just sealed takes the ones that failed
    before it along, ahead of itself."""
    first = batch[0]
    if first.wait_reason != GATEWAY_REFUSAL:
        return any(record.next_attempt_at <= now for record in batch)
    # The gateway would refuse it again as it is: it waits for a change or a person, never on a timer. What was
    # sealed behind it waits for the same reason, and says so.
    tally.because(GATEWAY_REFUSAL, first.wait_detail)
    _mark(ctx, _unsent(first.issuer_nif, first.environment), GATEWAY_REFUSAL, first.wait_detail, tally)
    return False


def _late(control: SendControl, batch: list[Record], now) -> bool:
    """Whether ``batch`` goes out late: any of it tried to leave before (it failed, or the sending that had it never came
    back), or it may reach the AEAT past its margin (its own sending was lost, the server stopped right after the sale)."""
    lost = control.sending_until is not None and batch[0].created_at < control.sending_until
    return lost or batch[0].generated_on < now - ON_TIME or any(
        record.attempts or record.wait_reason or record.status == Record.Status.SENT for record in batch
    )


def _envelope(ctx: OperationContext, batch: list[Record], route: str, *, incident: bool) -> str:
    """The envelope that carries ``batch``, validated; ``SchemaError`` / ``UndeclarableRecord`` if it cannot be."""
    system = system_for(ctx)
    unbuilt = [record for record in batch if not record.xml]
    for record in unbuilt:
        _build_xml(record, system)
    whole = envelope.submission(
        obligado_name=batch[0].issuer_name,
        obligado_nif=batch[0].issuer_nif,
        registros=[record.xml for record in batch],
        representative=(
            (producer.MANUFACTURER["NombreRazon"], producer.MANUFACTURER["NIF"])
            if route == Config.Route.ERPLORA
            else None
        ),
        incident=incident,
    )
    xsd.validate(whole)
    if unbuilt:
        Record.objects.bulk_update(unbuilt, ["xml", "xml_built_at", "updated_at"])
    return whole


def _invalid(ctx: OperationContext, batch: list[Record], error: Exception, tally: _Tally, *, strict: bool) -> None:
    """A defect of ours: the chain stops loudly instead of sending what the AEAT would refuse."""
    if strict:
        logger.error("verifactu.sending %s does not pass the schema: %s", batch[0].invoice_number, error)
        raise Conflict(str(INVALID_RECORD), code="verifactu.invalid_record") from None
    # Told once, as every wait: a pass a minute repeats nothing while the defect stays the same.
    tally.because("xml_invalid", str(error))
    if _mark(ctx, _unsent(batch[0].issuer_nif, batch[0].environment), "xml_invalid", str(error), tally):
        _event(
            ctx,
            Event.Kind.FAILED,
            "xml_invalid",
            {"invoice_number": batch[0].invoice_number, "detail": str(error)},
            severity="critical",
        )
    tally.waiting += len(batch)


def prepare(
    ctx: OperationContext, config: Config, chain: tuple[str, str], tally: _Tally, *, strict: bool
) -> Shipment | None:
    """What leaves of ``chain`` (issuer, environment) now, its control row and its records locked; ``None`` when nothing
    does, told to a person who asked for it (``strict``, who also skips the wait after a failure) or in ``tally``."""
    now = timezone.now()
    issuer_nif, environment = chain
    records = _unsent(issuer_nif, environment)
    route, certificate, problem = _certificate(config, environment, ctx)
    if problem:
        _held_back(ctx, records, problem, tally, strict=strict)
        return None
    control = _turn(issuer_nif, environment, now, strict=strict)
    if control is None:
        tally.waiting += records.count()
        return None
    batch = list(records.select_for_update().order_by("sequence")[: envelope.MAX_RECORDS])
    if not batch or not (strict or _due(ctx, batch, now, tally)):
        tally.waiting += len(batch)
        return None
    incident = _late(control, batch, now)
    try:
        whole = _envelope(ctx, batch, route, incident=incident)
    except (xsd.SchemaError, envelope.UndeclarableRecord) as error:
        _invalid(ctx, batch, error, tally, strict=strict)
        return None
    outgoing = OutgoingOut(
        hub=presenter(ctx.scope),
        issuer_nif=issuer_nif,
        environment=environment,
        route=route,
        envelope=whole,
        certificate=certificate,
        incident=incident,
        started_at=now,
        record_ids=[record.id for record in batch],
    )
    return Shipment(control, batch, outgoing)


def chains_waiting(records=None) -> list[tuple[str, str]]:
    """The chains (issuer, environment) with something to send."""
    records = _unsent() if records is None else records
    return sorted(records.order_by().values_list("issuer_nif", "environment").distinct())


def _send(ctx: OperationContext, *, only: Record | None = None) -> _Tally:
    """A person's pass of the queue (VERIFACTU-F21), or the chain of ``only`` now (VERIFACTU-F25), waiting for each
    answer in this transaction, whose lock on the chain keeps every other sending of it out."""
    tally = _Tally()
    config = _config(lock=False)
    strict = only is not None
    scope = _unsent(only.issuer_nif, only.environment) if strict else _unsent()
    if closed(ctx, scope, only.environment if strict else config.environment, tally, strict=strict):
        return tally
    for chain in chains_waiting(scope):
        shipment = prepare(ctx, config, chain, tally, strict=strict)
        if shipment is not None:
            _outlast_the_gateway()
            settle(ctx, shipment, present(shipment.outgoing), tally)
    return tally


def tell_pass(ctx: OperationContext, tally: _Tally, *, asked: bool = False) -> None:
    """The audit's line and the notice of a pass that sent or changed something, or that a person ``asked`` for."""
    if not (tally.sent or tally.changed or asked):
        return
    counts = {
        "sent": tally.sent,
        "accepted": tally.accepted + tally.accepted_with_errors,
        "rejected": tally.rejected,
        "waiting": tally.waiting,
    }
    if tally.sent or asked:
        _event(ctx, Event.Kind.QUEUE_PROCESSED, "queue_processed", counts)
    record_event(ctx, events.CONTINGENCY_PROCESSED, counts)
