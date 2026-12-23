"""The Invoices list as its CSV, its PDF and the Excel of whoever only sees their own hold it (INVOICE-F24): the full
invoice that repeats the figures of a ticket of the same list names the ticket and carries no amounts, so the file adds up
to the list's «Invoiced» figure."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.invoice.queries.invoices import filter_invoices, ordered
from apps.invoice.queries.revenue import added_once
from apps.invoice.queries.rows import _page, invoice_row, with_links
from apps.invoice.schemas.export import DownloadedPage
from apps.invoice.schemas.invoices import InvoiceListIn

NO_AMOUNTS = {"base_amount": None, "tax_amount": None, "total_amount": None}


@operation(
    "invoice.invoice.downloaded",
    kind="query",
    permission="invoice.view_invoice",
    input=InvoiceListIn,
    output=DownloadedPage,
    ai=INTERNAL,
)
def downloaded_invoices(ctx: OperationContext, params: InvoiceListIn) -> dict:
    listed = filter_invoices(ctx, params)
    page = _page(ordered(with_links(listed).select_related("substitutes"), params), params, _row)
    ids = [row["id"] for row in page["rows"]]
    added = set(added_once(listed.filter(id__in=ids), listed=listed).values_list("id", flat=True))
    return {**page, "rows": [row if row["id"] in added else row | NO_AMOUNTS for row in page["rows"]]}


def _row(invoice) -> dict:
    replaced = invoice.substitutes
    return {**invoice_row(invoice), "replaces_number": replaced.number if replaced else None}
