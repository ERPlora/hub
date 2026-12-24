"""Ninja routes of the printing app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): ids travel in the input, because a route takes one parameter, the
operation's input. ``jobs/claim``, ``jobs/complete`` and ``jobs/fail`` are the device's (base's
``/ws/print`` calls the same operations). ``POST devices`` sets up the device that calls (its ``X-Device-Id``);
a device's own id never travels in a URL, which access logs keep (``printing.device.get`` has no route): ``devices/detail``
takes its registration id, the one the devices screen lists.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from apps.printing import queries, services
from apps.printing.schemas.claims import JobClaimIn, JobCompleteIn, JobFailIn
from apps.printing.schemas.devices import CoverageIn, DeviceListIn, DeviceRefIn, DeviceRegisterIn, DeviceUpdateIn
from apps.printing.schemas.jobs import JobCancelIn, JobCreateIn, JobListIn, JobRefIn
from apps.printing.schemas.printers import (
    PrinterIn,
    PrinterListIn,
    PrinterRefIn,
    PrinterSheetIn,
    PrinterTestIn,
    PrinterUpdateIn,
)
from apps.printing.schemas.settings import SettingsPatchIn
from base.api.files import MAX_FILE_BODY
from base.request_body import accept_body_up_to

router = Router(tags=["printing"])


# Settings


@bind(router, "printing.settings.get", "/printing/settings")
async def settings_get(request):
    return await run_operation(request, queries.settings.get_settings)


@bind(router, "printing.settings.update", "/printing/settings")
async def settings_update(request, data: SettingsPatchIn):
    return await run_operation(request, services.settings.update_settings, data)


# Printers


@bind(router, "printing.printer.list", "/printing/printers")
async def printer_list(request, params: Query[PrinterListIn]):
    return await run_operation(request, queries.printers.list_printers, params)


@bind(router, "printing.printer.get", "/printing/printers/detail")
async def printer_get(request, params: Query[PrinterRefIn]):
    return await run_operation(request, queries.printers.get_printer, params)


@bind(router, "printing.printer.status", "/printing/printers/status")
async def printer_status(request, params: Query[PrinterRefIn]):
    return await run_operation(request, queries.printers.printer_status, params)


@bind(router, "printing.printer.create", "/printing/printers", status=201)
async def printer_create(request, data: PrinterIn):
    return await run_operation(request, services.printers.create_printer, data)


@bind(router, "printing.printer.update", "/printing/printers/update")
async def printer_update(request, data: PrinterUpdateIn):
    return await run_operation(request, services.printers.update_printer, data)


@bind(
    router, "printing.printer.test", "/printing/printers/test", status=201,
    description="Prints a test page on a printer, named by its name or id: the device next to it prints the sheet "
    "with the printer's address and the time, or an A4 page on the system printer. waits_for_device tells whether it "
    "waits in the queue for a device to print it. Printers print as an image; when the image prints wrong, "
    "encoding_probe prints the lettered test instead (one line per character set, A to E) and the answer lists the "
    "lines: the line that shows «€» right gives the encoding and code_table to set the printer to text with "
    "(printing.printer.update).",
)
async def printer_test(request, data: PrinterTestIn):
    return await run_operation(request, services.queueing.test_printer, data)


@bind(
    router, "printing.printer.test_drawer", "/printing/printers/test_drawer", status=201,
    description="Tests the cash drawer connected to a receipt printer, named by its name or id: the device next to it "
    "opens the drawer and prints nothing. An equipment test, not a cash movement: no amount, no open cash session, "
    "nothing in the Cash Register session. Not for the system printer, which has no drawer. waits_for_device tells "
    "whether it waits in the queue for a device to open it.",
)
async def printer_test_drawer(request, data: PrinterRefIn):
    return await run_operation(request, services.queueing.test_drawer, data)


@bind(router, "printing.printer.read_sheet", "/printing/printers/read_sheet")
@decorate_view(accept_body_up_to(MAX_FILE_BODY))
async def printer_read_sheet(request, data: PrinterSheetIn):
    return await run_operation(request, services.printers.read_sheet, data)


# Jobs


@bind(router, "printing.job.list", "/printing/jobs")
async def job_list(request, params: Query[JobListIn]):
    return await run_operation(request, queries.jobs.list_jobs, params)


@bind(router, "printing.job.summary", "/printing/jobs/summary")
async def job_summary(request):
    return await run_operation(request, queries.summary.job_summary)


@bind(router, "printing.job.get", "/printing/jobs/detail")
async def job_get(request, params: Query[JobRefIn]):
    return await run_operation(request, queries.jobs.get_job, params)


@bind(router, "printing.job.create", "/printing/jobs", status=201)
async def job_create(request, data: JobCreateIn):
    return await run_operation(request, services.queueing.create_job, data)


@bind(router, "printing.job.claim", "/printing/jobs/claim")
async def job_claim(request, data: JobClaimIn):
    return await run_operation(request, services.claims.claim_job, data)


@bind(router, "printing.job.complete", "/printing/jobs/complete")
async def job_complete(request, data: JobCompleteIn):
    return await run_operation(request, services.claims.complete_job, data)


@bind(router, "printing.job.fail", "/printing/jobs/fail")
async def job_fail(request, data: JobFailIn):
    return await run_operation(request, services.claims.fail_job, data)


@bind(
    router, "printing.job.retry", "/printing/jobs/retry",
    description="Sends a queued, failed or unknown print job (or a sent one with no answer) back to the queue, named "
    "by its id or the number of its document: its attempts start again, and if its printer is no longer active it goes "
    "to the printer of its function now. An unknown job may have printed: sending it again may print it twice.",
)
async def job_retry(request, data: JobRefIn):
    return await run_operation(request, services.job_actions.retry_job, data)


@bind(router, "printing.job.cancel", "/printing/jobs/cancel")
async def job_cancel(request, data: JobCancelIn):
    return await run_operation(request, services.job_actions.cancel_job, data)


# The devices that print


@bind(router, "printing.device.list", "/printing/devices")
async def device_list(request, params: Query[DeviceListIn]):
    return await run_operation(request, queries.devices.list_devices, params)


@bind(router, "printing.device.detail", "/printing/devices/detail")
async def device_detail(request, params: Query[DeviceRefIn]):
    return await run_operation(request, queries.devices.get_device_detail, params)


@bind(router, "printing.device.register", "/printing/devices", status=201)
async def device_register(request, data: DeviceRegisterIn):
    return await run_operation(request, services.devices.register_device, data)


@bind(router, "printing.device.update", "/printing/devices/update")
async def device_update(request, data: DeviceUpdateIn):
    return await run_operation(request, services.devices.update_device, data)


@bind(router, "printing.device.retire", "/printing/devices/retire")
async def device_retire(request, data: DeviceRefIn):
    return await run_operation(request, services.devices.retire_device, data)


@bind(router, "printing.device.coverage", "/printing/devices/coverage")
async def device_coverage(request, params: Query[CoverageIn]):
    return await run_operation(request, queries.devices.device_coverage, params)


@bind(router, "printing.device.health", "/printing/devices/health")
async def device_health(request, params: Query[CoverageIn]):
    return await run_operation(request, queries.health.device_health, params)
