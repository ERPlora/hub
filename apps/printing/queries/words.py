"""What the print queue and the printers say in words, in the reader's language: a device's last error, and why a job is
where it is."""

from django.utils.translation import pgettext, pgettext_lazy

from apps.printing.models import PrintJob

_UNREACHABLE = pgettext_lazy("device error", "The printer does not answer. Check that it is on and connected.")
_UPDATE_APP = pgettext_lazy("device error", "This device could not prepare the document. Update the ERPlora app.")
#: The app's error codes and the sentence that says each one. A refused connection and a silent printer ask the same of
#: the person (switch it on, connect it), so they share one.
DEVICE_ERRORS = {
    "printer_unreachable": _UNREACHABLE,
    "io_error": _UNREACHABLE,
    "bluetooth_permission_denied": pgettext_lazy(
        "device error",
        "ERPlora is not allowed to use Bluetooth. Allow “Nearby devices” in the device's settings.",
    ),
    "invalid_printer_address": pgettext_lazy(
        "device error", "The printer's address is not valid. Correct it by editing the printer."
    ),
    "unknown_document_type": _UPDATE_APP,
    "invalid_payload": _UPDATE_APP,
    "print_outcome_unknown": pgettext_lazy(
        "device error", "The printer cut off partway through the paper: check whether it came out whole."
    ),
}


def device_error(error: str) -> str:
    """A device's last error in words when it is one of the app's codes; any other text, as it came (an app older than
    the codes says it in its own words)."""
    return str(DEVICE_ERRORS.get(error, error))


def job_detail(job: PrintJob, *, stale: bool) -> str:
    """Why a job is where it is: who cancelled it and why, or who sent it again and, after that, that the device did
    not answer or its last error."""
    if job.status == PrintJob.Status.CANCELLED:
        said = [
            job.cancelled_by and pgettext("print job", "Cancelled by %(who)s") % {"who": job.cancelled_by},
            job.cancel_reason and pgettext("print job", "Reason: %(reason)s") % {"reason": job.cancel_reason},
        ]
    else:
        error = job.last_error and pgettext("print job", "Last error: %(error)s") % {"error": device_error(job.last_error)}
        said = [
            job.retried_by and pgettext("print job", "Sent again by %(who)s") % {"who": job.retried_by},
            pgettext("print job", "No answer from the device") if stale else error,
        ]
    return " · ".join(part for part in said if part)
