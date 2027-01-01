"""Whether a device is there to print now, and so whether the station of a function answers: the Home's health row and
System's «Your printer» read the same answer."""

from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

from apps.printing.models import PrintJob
from apps.printing.schemas.devices import CoverageIn
from apps.printing.schemas.health import DeviceHealthOut

from . import device_reads, waiting


@operation(
    "printing.device.health",
    kind="query",
    permission="printing.view_settings",
    input=CoverageIn,
    output=DeviceHealthOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "is the receipt printer working right now?",
                "is the receipt station connected at the moment?",
            ),
            "es": (
                "¿funciona ahora mismo la impresora de tiques?",
                "¿está conectada en este momento la impresora de los tiques?",
            ),
        },
        "description": "Whether the station of a function (receipt, kitchen, bar, label) answers right now: ok when a "
        "device set up to print it gave news in the last 90 s and its printer answers, no_signal when it is set up but "
        "quiet (the ERPlora app is closed or the device is off) or its printer does not answer (printer_error says "
        "why), not_configured when no device is set up to print it.",
    },
)
def device_health(ctx: OperationContext, params: CoverageIn) -> dict:
    """Whether the station of a function (receipt, kitchen, bar or label) answers right now. ok: a device set up to
    print it on receipt paper gave news in the last 90 seconds; no_signal: one is set up but quiet (the ERPlora app
    is closed or the device is off); not_configured: none is set up."""
    usage = params.usage
    configured, _waiting = waiting.coverage([usage])[usage]
    if not configured:
        return {"usage": usage, "state": "not_configured", "printer_error": None}
    on, paper = device_reads.devices_on(timezone.now()), (usage, PrintJob.Format.RECEIPT)
    answering, _takeable = waiting._takeable(on, [usage], answering=True)
    if paper in answering:
        return {"usage": usage, "state": "ok", "printer_error": None}
    reached, _takeable = waiting._takeable(on, [usage])
    error = waiting.silent_printer_errors([usage]).get(usage) if paper in reached else None
    return {"usage": usage, "state": "no_signal", "printer_error": error}
