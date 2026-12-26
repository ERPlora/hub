"""Read operations of the invoice app (``READ ONLY``), and how a document is read.

``rows.invoice_row`` and ``rows.invoice_detail`` are the one way a document becomes an output: the lists, the
detail, the document of a sale and every write (services/) answer with them, so what the screen shows and what the
assistant reads never drift apart; the same for ``series.series_row`` and ``issuer.issuer_row``.
``rows.document_of_sale`` finds the document in force of a sale (its full invoice when its ticket was replaced).
``documents.render_document`` writes the printable A4 document (``templates/invoice/invoice.html``) in the reader's
language.
"""

# Importing a module registers its operations: the modules with operations come first, in the order the registry
# lists them, and the helpers follow.
from . import (
    public as public,
    invoices as invoices,
    export as export,
    downloaded as downloaded,
    pdf as pdf,
    pages as pages,
    emails as emails,
    email_copies as email_copies,
    scheduled_pending as scheduled_pending,
    refunds as refunds,
    series as series,
    rectifying as rectifying,
    manual_figures as manual_figures,
    numbering as numbering,
    issuer as issuer,
    platform_invoices as platform_invoices,
    documents as documents,
    fiscal_archive as fiscal_archive,
    quotes as quotes,
    quote_documents as quote_documents,
    document_templates as document_templates,
    document_look as document_look,
    quote_numbering as quote_numbering,
    revenue as revenue,
    revenue_breakdown as revenue_breakdown,
    owed as owed,
    list_totals as list_totals,
    catalog as catalog,
    category_rates as category_rates,
    quote_sheet as quote_sheet,
    records as records,
    overdue as overdue,
    said as said,
    ownership as ownership,
    platform_reading as platform_reading,
    printed_rows as printed_rows,
    rows as rows,
)
