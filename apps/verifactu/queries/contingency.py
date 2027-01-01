"""The queue (``verifactu.contingency.list``): the records not in the AEAT yet, in the order they go out."""

from live.context import OperationContext
from live.operations import operation

from apps.verifactu.models.records import Record, wait_reason_text
from apps.verifactu.schemas.contingency import ContingencyListIn, QueueRowOut
from apps.verifactu.schemas.fields import Page
from base.text_search import contains_text

from .next_attempt import with_next_attempt
from .reads import VIEW, page


def _queue_row(record: Record) -> dict:
    return {
        "id": record.id,
        "invoice_number": record.invoice_number,
        "record_type": record.record_type,
        "environment": record.environment,
        "attempts": record.attempts,
        "status": record.status,
        # As get_record: a refusal of the gateway waits for a change, never on a timer.
        "next_attempt_at": None
        if record.wait_reason == "refused"
        else record.next_attempt,
        "last_error": wait_reason_text(record.wait_reason, record.wait_detail)
        if record.wait_reason
        else "",
        "created_at": record.created_at,
    }


@operation(
    "verifactu.contingency.list",
    kind="query",
    permission=VIEW,
    input=ContingencyListIn,
    output=Page[QueueRowOut],
    ai={
        "description": "The queue: the VeriFactu records still to be sent (pending, or sent without answer), in the "
        "order they go out, with their attempts, next attempt and last error. The rejected are never in it: how many "
        "invoices are not in the AEAT yet is verifactu.stats.compliance_summary.",
        "asks": {
            "en": (
                "what is queued for the AEAT?",
                "show me the VeriFactu contingency queue",
            ),
            "es": (
                "¿qué registros esperan en la cola de Hacienda?",
                "enséñame la contingencia de VeriFactu",
            ),
        },
    },
)
def list_queue(ctx: OperationContext, data: ContingencyListIn) -> dict:
    """Lists the queue: the VeriFactu records still to go to the AEAT (pending, or sent without an answer), in the order
    they go out.

    Each with its attempts, next attempt and last error; searched by invoice number or last error, filtered by
    environment, a page at a time. The rejected are never in it: verifactu.stats.compliance_summary counts them."""
    queryset = with_next_attempt(Record.objects.filter(status__in=Record.UNSENT))
    if data.environment:
        queryset = queryset.filter(environment=data.environment)
    if data.search:
        queryset = queryset.filter(contains_text(data.search, "invoice_number", "wait_detail", "wait_reason"))
    if data.sort:
        prefix = "-" if data.dir == "desc" else ""
        # The column shows the time it goes out, not the one kept on the record.
        sort = "next_attempt" if data.sort == "next_attempt_at" else data.sort
        queryset = queryset.order_by(f"{prefix}{sort}", f"{prefix}id")
    else:
        queryset = queryset.order_by("environment", "issuer_nif", "sequence", "id")
    return page(queryset, data.limit, data.offset, _queue_row)
