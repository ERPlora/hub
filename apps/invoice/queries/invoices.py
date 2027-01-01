"""Invoices (INVOICE-F16, F17, F18, F20): the list, one document, the document of a sale and its printable A4 page;
and the rate a typed line of a manual invoice starts with (INVOICE-F03).
"""

from dataclasses import replace

from django.db.models import F
from django.utils import translation
from live.context import OperationContext
from live.operations import operation

from apps.invoice.queries.documents import render_document
from apps.invoice.queries.overdue import shown_status_order, status_filter
from apps.invoice.queries.ownership import INVOICES
from apps.invoice.queries.platform_reading import with_source
from apps.invoice.queries.rows import _page, document_of_sale, find_invoice, invoice_detail, invoice_row, with_links
from apps.invoice.schemas.invoices import (
    BySourceIn,
    BySourceOut,
    DocumentIn,
    DocumentOut,
    InvoiceFiltersIn,
    InvoiceGetIn,
    InvoiceListIn,
    InvoiceOut,
    InvoicePage,
    LineDefaultsIn,
    LineDefaultsOut,
)
from base.operations import call
from base.text_search import contains_text
from apps.tax.queries.jurisdiction import business_tax_kind
from apps.tax.queries.resolution import resolve_tax

SALE_GET = "sale.sale.get"
#: Seeing invoices is enough to find the invoice of a sale: Sales' read of the sale asks to see sales, and which sales
#: the caller reaches stays Sales' own rule (only theirs, without «See everyone's sales»).
NAMES_A_SALE = "sale.view_sale"

#: A sort column → its ordering; every one ends with the newest first, then the id.
_SORTS = {
    "issued_at": ["issued_at"],
    "issue_date": ["issue_date", "issued_at"],
    "number": ["series_code", "year", "sequence"],
    "customer_name": ["customer_name"],
    "total_amount": ["total_amount"],
    "status": ["shown_status"],
    "invoice_type": ["invoice_type"],
    "series_code": ["series_code", "year", "sequence"],
}


def _ordering(sort: str, direction: str) -> list:
    columns = [
        F(column).desc() if direction == "desc" else F(column).asc()
        for column in _SORTS[sort]
    ]
    tie = (
        [F("issued_at").desc(), F("id").desc()]
        if direction == "desc"
        else [F("issued_at").asc(), F("id").asc()]
    )
    return [*columns, *tie]


def ordered(invoices, params: InvoiceListIn):
    """``invoices`` in the order the list is asked in."""
    return invoices.alias(shown_status=shown_status_order()).order_by(*_ordering(params.sort, params.dir))


def filter_invoices(ctx: OperationContext, params: InvoiceFiltersIn):
    """The invoices the caller sees that match the list's search and filters."""
    return narrowed(INVOICES.visible(ctx), params)


def narrowed(invoices, params: InvoiceFiltersIn):
    """Of ``invoices``, those that match the list's search and filters."""
    if params.search:
        text = params.search.strip()
        invoices = invoices.filter(contains_text(text, "number", "customer_name", "customer_tax_id"))
    if params.status:
        invoices = invoices.filter(status_filter(params.status))
    if params.source_type:
        invoices = invoices.filter(with_source(params.source_type))
    exact = {
        "invoice_type": params.invoice_type,
        "series_code": params.series_code.strip().upper()
        if params.series_code
        else None,
        "customer_id": params.customer_id,
        "issue_date__gte": params.issue_date_from,
        "issue_date__lte": params.issue_date_to,
        "total_amount__gte": params.total_amount_from,
        "total_amount__lte": params.total_amount_to,
    }
    return invoices.filter(
        **{lookup: value for lookup, value in exact.items() if value is not None}
    )


@operation(
    "invoice.invoice.list",
    kind="query",
    permission="invoice.view_invoice",
    input=InvoiceListIn,
    output=InvoicePage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which invoices have we issued this month?",
                "show me the invoices of Carpintería Lema that are still pending",
                "which invoices are overdue?",
            ),
            "es": (
                "¿qué facturas hemos emitido este mes?",
                "busca las facturas de Carpintería Lema que siguen pendientes",
                "¿qué facturas están vencidas sin cobrar?",
            ),
        },
        "description": "List the invoices, the last issued first: search by number, customer's name or tax ID; filter "
        "by status (issued, paid, cancelled; pending: left to collect; overdue: left to collect past its due date), type "
        "(F1, F2 ticket, F3, R1–R5), "
        "series, source, issue dates and total (cents). Pages of up to 100."
    },
)
def list_invoices(ctx: OperationContext, params: InvoiceListIn) -> dict:
    """List the invoices, the last issued first, in pages of up to 100. Search by number, customer's name or tax ID, and
    filter by status, type, series, source, customer card, issue dates and total; invoice.invoice.export writes the same
    list to an Excel file."""
    invoices = filter_invoices(ctx, params)
    return _page(ordered(with_links(invoices), params), params, invoice_row)


@operation(
    "invoice.invoice.get",
    kind="query",
    permission="invoice.view_invoice",
    input=InvoiceGetIn,
    output=InvoiceOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "open FACT-2025-000317",
                "who was FACT-2025-000317 made out to, and for how much?",
            ),
            "es": (
                "abre la FACT-2025-000317",
                "¿a quién se le hizo la FACT-2025-000317 y por cuánto?",
            ),
        },
        "description": "Read one invoice by its number (or id): its issuer, recipient, lines, tax breakdown, totals, "
        "status, and the documents it rectifies, replaces or is rectified or replaced by."
    },
)
def get_invoice(ctx: OperationContext, params: InvoiceGetIn) -> dict:
    """Read one invoice by its number or id: issuer, recipient, lines, tax breakdown, totals and status. It also names
    the documents it rectifies or replaces, and those that rectify or replace it."""
    return invoice_detail(ctx, find_invoice(ctx, params.invoice_id, params.number))


@operation(
    "invoice.invoice.by_source",
    kind="query",
    permission="invoice.view_invoice",
    input=BySourceIn,
    output=BySourceOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which invoice belongs to sale 20261103-0012?",
                "did sale 20261103-0012 end up with a ticket or a full invoice?",
            ),
            "es": (
                "¿qué factura tiene la venta 20261103-0012?",
                "¿con qué documento se quedó la venta 20261103-0012?",
            ),
        },
        "description": "The invoice in force of a sale (by the sale's number of the day or id): its ticket or invoice, "
        "or the full invoice that replaced its ticket. Found false while it has none."
    },
)
def by_source(ctx: OperationContext, params: BySourceIn) -> dict:
    """Find the invoice in force of a sale, by the sale's number of the day or its id: its ticket or invoice, or the
    full invoice that replaced its ticket. found is false while the sale has none."""
    reader = replace(ctx, permissions=ctx.permissions | {NAMES_A_SALE})
    sale = call(reader, SALE_GET, {"sale_id": params.sale_id, "sale": params.sale})
    document = document_of_sale(sale.id)
    return {
        "found": document is not None,
        "invoice": invoice_detail(ctx, document) if document else None,
        "sale_number": sale.number,
    }


@operation(
    "invoice.invoice.document",
    kind="query",
    permission="invoice.view_invoice",
    input=DocumentIn,
    output=DocumentOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "show me FACT-2025-000317 as an A4 page",
                "let me see the sheet of FACT-2025-000317 as it is handed over",
            ),
            "es": (
                "enséñame la FACT-2025-000317 en A4",
                "enséñame la hoja de la FACT-2025-000317 tal como se entrega",
            ),
        },
        "description": "The printable A4 document of an invoice (by its number), a whole HTML page in the reader's "
        "language: issuer, recipient, lines, tax breakdown, totals and what it rectifies. duplicate marks a copy."
    },
)
def document(ctx: OperationContext, params: DocumentIn) -> dict:
    """The printable A4 document of an invoice, by its id or number, as a whole HTML page in the reader's language. It
    shows issuer, recipient, lines, tax breakdown, totals and what it rectifies; duplicate marks it as a copy, and
    invoice.invoice.pdf gives the same page as a PDF file."""
    invoice = find_invoice(ctx, params.invoice_id, params.number)
    with translation.override(ctx.language):
        html = render_document(invoice, duplicate=params.duplicate)
    return {"invoice_id": invoice.id, "number": invoice.number, "html": html}


# The general rate of a territory is the one of its generic categories: goods first, then services.
GENERAL_CATEGORIES = ("product.generic", "service.generic")


@operation(
    "invoice.invoice.line_defaults",
    kind="query",
    permission="invoice.add_invoice",
    input=LineDefaultsIn,
    output=LineDefaultsOut,
    ai={
        "asks": {
            "en": (
                "what VAT does a line I type by hand start with?",
                "which rate would a manual invoice line get today?",
            ),
            "es": (
                "¿con qué IVA empieza una línea escrita a mano?",
                "¿qué tipo lleva de entrada una línea de una factura manual?",
            ),
        },
        "description": "The rate a line of a manual invoice starts with when its rate is typed: the territory's "
        "general rate from its own rule in Taxes, or none when the territory has no rule of its own tax. The tax "
        "it is declared with is the territory's, read with tax.settings.get (VAT, IGIC in the Canary Islands, "
        "IPSI in Ceuta and Melilla)."
    },
)
def line_defaults(ctx: OperationContext, params: LineDefaultsIn) -> dict:
    """The rate a line of a manual invoice starts with when its rate is typed by hand: its territory's general rate, or
    none. It comes from the territory's own rule in Taxes, and is none when the territory has no rule of its own tax. A
    typed rate is declared subject, with the territory's tax (TAX-F11): a rule of another tax (a regional one kept with
    another tax; the national VAT never applies in a territory with its own) or an exempt one is never proposed."""
    tax = business_tax_kind()
    for key in GENERAL_CATEGORIES:
        resolution = resolve_tax(category_key=key)
        if resolution and resolution.tax_kind == tax and resolution.operation_class == "subject":
            return {"tax_rate": resolution.root.rate_pct}
    return {"tax_rate": None}
