"""VeriFactu's figures (``verifactu.stats.*``): what reached the AEAT, the records by status, the queue in
short and the latest events."""

from django.db.models import Count
from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

from apps.verifactu.models.audit import Event
from apps.verifactu.models.records import Record
from apps.verifactu.schemas.fields import NoInput
from apps.verifactu.schemas.stats import (
    ComplianceSummaryOut,
    ContingencySummaryOut,
    EventsOut,
    EventsRecentIn,
    RecordsByStatusOut,
)

from .events import event_out
from .next_attempt import with_next_attempt
from .reads import VIEW
from .route import config_row


@operation(
    "verifactu.stats.compliance_summary",
    kind="query",
    permission=VIEW,
    input=NoInput,
    output=ComplianceSummaryOut,
    expose_api=True,
    ai={
        "description": "How many VeriFactu records of invoices are not in the AEAT yet (not_in_aeat_count, the figure "
        "of the Home's panel of what VeriFactu has pending) and its two parts, which already add up to it: the ones in "
        "the queue, waiting to go out or for the AEAT's answer (queued_count), and the ones the AEAT rejected "
        "(rejected_count). Also how many are in the AEAT (in_aeat_count) and in total: whether every invoice reached "
        "the AEAT.",
        "asks": {
            "en": (
                "has everything reached the AEAT?",
                "is anything rejected or still not with the AEAT?",
            ),
            "es": (
                "¿ha llegado todo a Hacienda o falta algo?",
                "¿queda algo pendiente o rechazado sin llegar a la AEAT?",
                "¿tenemos facturas rechazadas o sin enviar a Hacienda?",
            ),
        },
    },
)
def compliance_summary(ctx: OperationContext, data: NoInput) -> ComplianceSummaryOut:
    """Counts the VeriFactu records of invoices not in the AEAT yet, the Home panel's figure, with its two parts: those
    in the queue and those the AEAT rejected.

    Also how many are in the AEAT and in total, to tell whether every invoice reached the AEAT. A record that a newer
    one corrects counts as its correction."""
    # A record a newer one corrects (VERIFACTU-F24) no longer counts: its correction does, in its own status.
    latest = Record.objects.filter(corrections__isnull=True)
    counts = dict(latest.values_list("status").annotate(total=Count("id")))
    queued = sum(counts.get(status, 0) for status in Record.UNSENT)
    rejected = counts.get(Record.Status.REJECTED, 0)
    return ComplianceSummaryOut(
        not_in_aeat_count=queued + rejected,
        queued_count=queued,
        rejected_count=rejected,
        in_aeat_count=sum(counts.get(status, 0) for status in Record.IN_AEAT),
        total=sum(counts.values()),
        environment=config_row().environment,
    )


@operation(
    "verifactu.stats.records_by_status",
    kind="query",
    permission=VIEW,
    input=NoInput,
    output=RecordsByStatusOut,
    ai={
        "description": "How many VeriFactu records are in each status.",
        "asks": {
            "en": (
                "break the VeriFactu registrations down by status",
                "VeriFactu per status: accepted, rejected and queued",
            ),
            "es": (
                "reparto de los registros de VeriFactu por estado",
                "registros aceptados, rechazados y en espera, por estado",
            ),
        },
    },
)
def records_by_status(ctx: OperationContext, data: NoInput) -> RecordsByStatusOut:
    """Counts the VeriFactu records in each status, one row per status with its name in the reader's language.

    Every record counts, also one that a newer record corrects; verifactu.stats.compliance_summary counts each as its
    correction."""
    counts = dict(Record.objects.values_list("status").annotate(total=Count("id")))
    return RecordsByStatusOut(
        rows=[
            {"status": status, "label": str(label), "total": counts.get(status, 0)}
            for status, label in Record.Status.choices
        ]
    )


@operation(
    "verifactu.stats.contingency_summary",
    kind="query",
    permission=VIEW,
    input=NoInput,
    output=ContingencySummaryOut,
    ai={
        "description": "The queue in short: how many records wait, how many are due now, and whether it is failing. "
        "The rejected are never in it: how many invoices are not in the AEAT yet is "
        "verifactu.stats.compliance_summary.",
        "asks": {
            "en": (
                "sum up the VeriFactu contingency: is it failing?",
                "how many filings to the AEAT wait, and how many are due?",
            ),
            "es": (
                "resume la contingencia de VeriFactu: ¿está fallando?",
                "¿cuántos envíos a Hacienda esperan y cuántos tocan ya?",
            ),
        },
    },
)
def contingency_summary(ctx: OperationContext, data: NoInput) -> ContingencySummaryOut:
    """Sums up the VeriFactu queue: how many records wait, how many are due now, and whether it is failing (ok, warning
    or danger).

    The rejected are never in it: how many invoices are not in the AEAT yet is verifactu.stats.compliance_summary."""
    queued = Record.objects.filter(status__in=Record.UNSENT)
    count = queued.count()
    failing = queued.filter(attempts__gt=0).exists()
    return ContingencySummaryOut(
        queued_count=count,
        overdue_count=with_next_attempt(queued).filter(next_attempt__lte=timezone.now()).count(),
        severity="ok" if count == 0 else ("danger" if failing else "warning"),
    )


@operation(
    "verifactu.stats.events_recent",
    kind="query",
    permission=VIEW,
    input=EventsRecentIn,
    output=EventsOut,
    ai={
        "description": "The latest VeriFactu audit events.",
        "asks": {
            "en": (
                "what has happened lately in VeriFactu?",
                "show the ten latest fiscal events",
            ),
            "es": (
                "¿qué ha pasado últimamente en VeriFactu?",
                "dame los diez sucesos fiscales más recientes",
            ),
        },
    },
)
def events_recent(ctx: OperationContext, data: EventsRecentIn) -> EventsOut:
    """Gives the latest VeriFactu audit events, newest first, up to 20 (10 by default), each message in the reader's
    language.

    To search and filter them a page at a time there is verifactu.event.list."""
    events = Event.objects.select_related("record").order_by("-created_at", "-id")[
        : data.limit
    ]
    return EventsOut(rows=[event_out(event) for event in events])
