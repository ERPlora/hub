"""The bill and the receipt at the main till (PRINTING-F26): while the settings leave them to it, a device without an
active receipt printer of its own is refused them, and its screens hide their print buttons."""

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation

from apps.printing import documents
from apps.printing.models import PrintJob, Settings
from apps.printing.schemas.devices import ReceiptsHereOut
from apps.printing.schemas.fields import EmptyIn

from .device_reads import this_device_key
from .job_printer import prints_receipts
from .settings import current_settings

MAIN_DEVICE_ONLY = _("The bill and the receipt are printed at the main till: this device has no receipt printer of its own.")


def check_main_device(ctx: OperationContext, document_type: str, paper: str, settings: Settings) -> None:
    """Refuses the customer's paper on a receipt printer (the receipt, the bill, the invoice) asked for from a device
    that may not print it; any other paper passes."""
    if paper != PrintJob.Format.RECEIPT or document_type not in documents.CUSTOMER_DOCUMENTS:
        return
    if not prints_receipts(this_device_key(ctx), settings):
        with translation.override(ctx.language):
            raise Conflict(str(MAIN_DEVICE_ONLY), code="printing.main_device_only")


@operation(
    "printing.device.can_print_receipts",
    kind="query",
    permission="printing.print",
    input=EmptyIn,
    output=ReceiptsHereOut,
    not_for_models="system",
)
def can_print_receipts(ctx: OperationContext, data: EmptyIn) -> dict:
    return {"allowed": prints_receipts(this_device_key(ctx), current_settings())}
