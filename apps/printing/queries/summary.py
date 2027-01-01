"""How printing is going, by function: its printers, its queue and what nobody is there to print."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.printing.models import PrintJob
from apps.printing.schemas.devices import CoverageIn
from apps.printing.schemas.fields import EmptyIn
from apps.printing.schemas.jobs import FailedCountOut, JobSummaryOut, UnknownCountOut

from .device_reads import this_device_key
from .job_printer import active_printers, prints_on
from .settings import DEFAULT_FIELDS, USAGES, current_settings
from .waiting import UNKNOWN, coverage, queue_counts, signed_out_usages, silent_printer_errors, stalled_by_cause


@operation(
    "printing.job.summary",
    kind="query",
    permission="printing.view_settings",
    input=EmptyIn,
    output=JobSummaryOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "how is printing going?",
                "is any print job stuck?",
                "is the print queue healthy?",
            ),
            "es": (
                "¿cómo va la cola de impresión?",
                "¿hay alguna impresión atascada?",
                "¿se están imprimiendo los pedidos de cocina?",
            ),
        },
        "description": "How printing is going, by function (receipts, kitchen, bar, labels): its active printers, the "
        "one chosen in the settings, how many jobs wait and since when, how many a device has, how many failed, how "
        "many are unknown (nobody knows whether they printed: a person prints them again or cancels them), how "
        "many have waited a minute with no device on to print them, how many have waited a minute on a printer that "
        "is not responding and why, and whether the device set up for it lost its "
        "session because someone entered on another device and the plan covers no more devices at a time."
    },
)
def job_summary(ctx: OperationContext, data: EmptyIn) -> dict:
    """How printing is going by function (receipts, kitchen, bar, labels): its printers and its jobs waiting, sent,
    failed and unknown. The totals of every function come too. Each function also gives the printer chosen in the
    settings, where its next job goes, how many jobs have waited a minute or more with no device on to print them,
    and whether its device lost its session to the plan's limit of devices at a time."""
    counts = {
        row["usage"]: row
        for row in PrintJob.objects.values("usage").annotate(**queue_counts())
    }
    # The receipt goes to the printer of the till that looks, when it has one of its own (PRINTING-F22).
    active, settings, device = active_printers(), current_settings(), this_device_key(ctx)
    reach, stuck, signed_out = coverage(USAGES), stalled_by_cause(USAGES), signed_out_usages(USAGES)
    errors = silent_printer_errors(USAGES)
    usages = []
    for usage in USAGES:
        row = counts.get(usage, {})
        chosen = getattr(settings, DEFAULT_FIELDS[usage])
        mine = active.get(usage, [])
        printing_on = prints_on(usage, chosen, mine, device)
        usages.append(
            {
                "usage": usage,
                "printers": len(mine),
                "default_printer": chosen.name if chosen else None,
                "prints_on": printing_on.name if printing_on else None,
                "pending": row.get("pending", 0),
                "oldest_pending_at": row.get("oldest"),
                "sent": row.get("sent", 0),
                "failed": row.get("failed", 0),
                "unknown": row.get("unknown", 0),
                "unattended": reach[usage][1],
                "stalled": stuck[usage].device_off,
                "printer_silent": stuck[usage].printer_silent,
                "printer_error": errors.get(usage) if stuck[usage].printer_silent else None,
                "signed_out": usage in signed_out,
            }
        )
    return {
        "usages": usages,
        "pending": sum(row["pending"] for row in usages),
        "sent": sum(row["sent"] for row in usages),
        "failed": sum(row["failed"] for row in usages),
        "unknown": sum(row["unknown"] for row in usages),
    }


# The bell's «Check the paper of “…”», never the assistant's: printing.job.summary says the same, by function.
@operation(
    "printing.job.count_unknown",
    kind="query",
    permission="printing.view_settings",
    input=CoverageIn,
    output=UnknownCountOut,
    ai=INTERNAL,
)
def count_unknown(ctx: OperationContext, params: CoverageIn) -> dict:
    return {"usage": params.usage, "count": PrintJob.objects.filter(UNKNOWN, usage=params.usage).count()}


# The bell's «Printing failed in “…”» of the kitchen and the bar, never the assistant's: printing.job.summary says the same.
@operation(
    "printing.job.count_failed",
    kind="query",
    permission="printing.view_settings",
    input=CoverageIn,
    output=FailedCountOut,
    ai=INTERNAL,
)
def count_failed(ctx: OperationContext, params: CoverageIn) -> dict:
    return {"usage": params.usage, "count": PrintJob.objects.filter(usage=params.usage, status=PrintJob.Status.FAILED).count()}
