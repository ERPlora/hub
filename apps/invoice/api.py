"""Ninja routes of the invoice app: each route calls exactly one operation and holds no logic.

No path parameters (as ``apps.demo``): an invoice's id or number travels in the input, because a route
takes one parameter, the operation's input (none when the input has no fields). ``invoice.issuer.sync`` has no route: only the system calls it
(the SaaS's photo of the hub, through the platform). The page of an invoice and of a quote answer their A4 as HTML, for
the frame of their screen: only the hub frames it, it runs nothing and it is never cached.
"""

from live.ninja import bind, run_operation
from ninja import Query, Router
from ninja.decorators import decorate_view

from apps.invoice import queries, services
from apps.invoice.schemas.catalog import CatalogItemListIn
from apps.invoice.schemas.category_rates import CategoryRatesIn
from apps.invoice.schemas.document_templates import TemplateCreateIn, TemplateLogoIn, TemplateRefIn, TemplateUpdateIn
from apps.invoice.schemas.emails import (
    EmailCopyIn,
    EmailListIn,
    QuoteEmailCopyIn,
    QuoteEmailListIn,
    SendEmailIn,
    SendQuoteEmailIn,
)
from apps.invoice.schemas.export import InvoiceExportIn
from apps.invoice.schemas.revenue import RevenueIn
from apps.invoice.schemas.invoices import (
    BySourceIn,
    DocumentIn,
    FromSaleIn,
    InvoiceCreateIn,
    InvoiceGetIn,
    InvoiceListIn,
    MarkPaidIn,
    SubstituteIn,
)
from apps.invoice.schemas.issuer import IssuerIn
from apps.invoice.schemas.numbering import AllocationsIn, GapsIn
from apps.invoice.schemas.payment_details import PaymentDetailsIn
from apps.invoice.schemas.quote_numbering import QuoteNumberingIn
from apps.invoice.schemas.quotes import (
    QuoteConvertIn,
    QuoteCreateIn,
    QuoteDecisionIn,
    QuoteListIn,
    QuoteRefIn,
    QuoteUpdateIn,
)
from apps.invoice.schemas.rectifying import FromRefundIn, FromVoidIn, RectificationPreviewIn, RectifyIn
from apps.invoice.schemas.records import RecordRefIn
from apps.invoice.schemas.refunds import RefundGetIn
from apps.invoice.schemas.series import SeriesCreateIn, SeriesListIn, SeriesPeekIn, SeriesUpdateIn
from base.framed_page import PAGE_RESPONSE, framed_page
from base.public_images import MAX_UPLOAD_BODY
from base.request_body import accept_body_up_to

router = Router(tags=["invoice"])


# Invoices


@bind(router, "invoice.invoice.list", "/invoice/invoices")
async def invoice_list(request, params: Query[InvoiceListIn]):
    return await run_operation(request, queries.invoices.list_invoices, params)


@bind(router, "invoice.invoice.export", "/invoice/invoices/export")
async def invoice_export(request, params: Query[InvoiceExportIn]):
    return await run_operation(request, queries.export.export_invoices, params)


@bind(router, "invoice.invoice.revenue", "/invoice/revenue")
async def invoice_revenue(request, params: Query[RevenueIn]):
    return await run_operation(request, queries.revenue.revenue, params)


@bind(router, "invoice.invoice.revenue_breakdown", "/invoice/revenue/breakdown")
async def invoice_revenue_breakdown(request, params: Query[RevenueIn]):
    return await run_operation(request, queries.revenue_breakdown.revenue_breakdown, params)


@bind(router, "invoice.invoice.get", "/invoice/invoices/detail")
async def invoice_get(request, params: Query[InvoiceGetIn]):
    return await run_operation(request, queries.invoices.get_invoice, params)


@bind(router, "invoice.invoice.by_source", "/invoice/invoices/by_source")
async def invoice_by_source(request, params: Query[BySourceIn]):
    return await run_operation(request, queries.invoices.by_source, params)


@bind(router, "invoice.invoice.document", "/invoice/invoices/document")
async def invoice_document(request, params: Query[DocumentIn]):
    return await run_operation(request, queries.invoices.document, params)


@bind(router, "invoice.invoice.pdf", "/invoice/invoices/pdf")
async def invoice_pdf(request, params: Query[DocumentIn]):
    return await run_operation(request, queries.pdf.invoice_pdf, params)


@bind(router, "invoice.invoice.page", "/invoice/invoices/page", openapi_extra=PAGE_RESPONSE)
async def invoice_page(request, params: Query[DocumentIn]):
    return framed_page(await run_operation(request, queries.pages.page_of_invoice, params))


@bind(
    router, "invoice.invoice.print", "/invoice/invoices/print",
    description="Prints an invoice's A4 page (by its id or number) on the system printer, in the reader's language "
    "and with its VeriFactu QR; duplicate marks it as a copy. Each call prints one. With no system printer for it (or "
    "its VeriFactu record unreadable) it fails with the reason and nothing is printed. waits_for_device tells whether "
    "it waits in the queue for a device to print it. It issues nothing.",
)
async def invoice_print(request, data: DocumentIn):
    return await run_operation(request, services.paper.print_invoice, data)


@bind(router, "invoice.email.list", "/invoice/emails")
async def email_list(request, params: Query[EmailListIn]):
    return await run_operation(request, queries.emails.list_emails, params)


@bind(router, "invoice.email.copy", "/invoice/emails/copy")
async def email_copy(request, params: Query[EmailCopyIn]):
    return await run_operation(request, queries.email_copies.email_copy, params)


@bind(router, "invoice.email.send", "/invoice/emails/send")
async def email_send(request, data: SendEmailIn):
    return await run_operation(request, services.emails.send_email, data)


@bind(router, "invoice.invoice.line_defaults", "/invoice/invoices/line_defaults")
async def invoice_line_defaults(request):
    return await run_operation(request, queries.invoices.line_defaults)


@bind(router, "invoice.invoice.category_rates", "/invoice/invoices/category_rates")
async def invoice_category_rates(request, params: Query[CategoryRatesIn]):
    return await run_operation(request, queries.category_rates.category_rates, params)


@bind(
    router,
    "invoice.catalog_item.search",
    "/invoice/catalog_items",
    description="The products (Inventory) and services (Services) a quote or a manual invoice can take as an item line: "
    "each with its description, its unit_price without tax in cents and the rate and key of its tax category; one no tax "
    "rule applies to comes without price or rate, and no_tax_rule gives the reason. sources lists which of the two "
    "catalogs the caller can take from, and apps_not_on which of the two apps is not on in the business: nothing of it "
    "was searched.",
)
async def catalog_item_list(request, params: Query[CatalogItemListIn]):
    return await run_operation(request, queries.catalog.list_catalog_items, params)


@bind(router, "invoice.invoice.create", "/invoice/invoices", status=201)
async def invoice_create(request, data: InvoiceCreateIn):
    return await run_operation(request, services.manual.create, data)


@bind(router, "invoice.invoice.create_from_sale", "/invoice/invoices/from_sale")
async def invoice_create_from_sale(request, data: FromSaleIn):
    return await run_operation(request, services.from_sale.create_from_sale, data)


@bind(router, "invoice.invoice.substitute", "/invoice/invoices/substitute")
async def invoice_substitute(request, data: SubstituteIn):
    return await run_operation(request, services.substitution.substitute, data)


@bind(router, "invoice.invoice.mark_paid", "/invoice/invoices/mark_paid")
async def invoice_mark_paid(request, data: MarkPaidIn):
    return await run_operation(request, services.paying.mark_paid, data)


@bind(
    router, "invoice.invoice.rectification_preview", "/invoice/invoices/rectification_preview",
    description="The rectifying invoice that rectifying an invoice (by its number) with that reason and type would "
    "issue now, before issuing it: the invoice it rectifies (number, date, customer, total and what is left of it), "
    "its type (R1 by default, R5 for a ticket), the reason, this year's RECT series and the next number (not reserved: "
    "another one issued before takes it), today's date, and its base, tax, total and lines in negative. It changes "
    "nothing and takes no number: invoice.invoice.rectify issues it. When the invoice cannot be rectified it is "
    "refused with the reason.",
)
async def invoice_rectification_preview(
    request, params: Query[RectificationPreviewIn]
):
    return await run_operation(request, queries.rectifying.rectification_preview, params)


@bind(router, "invoice.invoice.rectify", "/invoice/invoices/rectify")
async def invoice_rectify(request, data: RectifyIn):
    return await run_operation(request, services.rectifying.rectify, data)


@bind(
    router,
    "invoice.invoice.rectify_from_refund",
    "/invoice/invoices/rectify_from_refund",
)
async def invoice_rectify_from_refund(request, data: FromRefundIn):
    return await run_operation(request, services.rectifying.rectify_from_refund, data)


@bind(
    router, "invoice.invoice.rectify_from_void", "/invoice/invoices/rectify_from_void"
)
async def invoice_rectify_from_void(request, data: FromVoidIn):
    return await run_operation(request, services.rectifying.rectify_from_void, data)


# Refunds of the Sales app, as an invoice names them


@bind(router, "invoice.refund.get", "/invoice/refunds/detail")
async def refund_get(request, params: Query[RefundGetIn]):
    return await run_operation(request, queries.refunds.get_refund, params)


# Series


@bind(router, "invoice.series.list", "/invoice/series")
async def series_list(request, params: Query[SeriesListIn]):
    return await run_operation(request, queries.series.list_series, params)


@bind(router, "invoice.series.peek_next", "/invoice/series/peek_next")
async def series_peek_next(request, params: Query[SeriesPeekIn]):
    return await run_operation(request, queries.series.peek_next, params)


@bind(router, "invoice.series.get", "/invoice/series/detail")
async def series_get(request, params: Query[SeriesPeekIn]):
    return await run_operation(request, queries.series.get_series, params)


@bind(router, "invoice.series.create", "/invoice/series", status=201)
async def series_create(request, data: SeriesCreateIn):
    return await run_operation(request, services.series.create_series, data)


@bind(router, "invoice.series.update", "/invoice/series/update")
async def series_update(request, data: SeriesUpdateIn):
    return await run_operation(request, services.series.update_series, data)


# Numbering


@bind(router, "invoice.numbering.status", "/invoice/numbering/status")
async def numbering_status(request):
    return await run_operation(request, queries.numbering.numbering_status)


@bind(router, "invoice.numbering.gaps", "/invoice/numbering/gaps")
async def numbering_gaps(request, params: Query[GapsIn]):
    return await run_operation(request, queries.numbering.numbering_gaps, params)


@bind(router, "invoice.numbering.allocations", "/invoice/numbering/allocations")
async def numbering_allocations(request, params: Query[AllocationsIn]):
    return await run_operation(request, queries.numbering.allocations, params)


# The issuer


@bind(router, "invoice.issuer.get", "/invoice/issuer")
async def issuer_get(request):
    return await run_operation(request, queries.issuer.get_issuer)


@bind(router, "invoice.issuer.update", "/invoice/issuer")
async def issuer_update(request, data: IssuerIn):
    return await run_operation(request, services.issuer.update_issuer, data)


@bind(router, "invoice.payment_details.update", "/invoice/payment_details")
async def payment_details_update(request, data: PaymentDetailsIn):
    return await run_operation(request, services.payment_details.update_payment_details, data)


# Quotes


@bind(router, "invoice.quote.list", "/invoice/quotes")
async def quote_list(request, params: Query[QuoteListIn]):
    return await run_operation(request, queries.quotes.list_quotes, params)


@bind(router, "invoice.quote.line_defaults", "/invoice/quotes/line_defaults")
async def quote_line_defaults(request):
    return await run_operation(request, queries.quote_sheet.quote_line_defaults)


@bind(router, "invoice.quote.category_rates", "/invoice/quotes/category_rates")
async def quote_category_rates(request, params: Query[CategoryRatesIn]):
    return await run_operation(request, queries.quote_sheet.quote_category_rates, params)


@bind(router, "invoice.quote.catalog", "/invoice/quotes/catalog")
async def quote_catalog(request, params: Query[CatalogItemListIn]):
    return await run_operation(request, queries.quote_sheet.quote_catalog, params)


@bind(router, "invoice.quote.issuer", "/invoice/quotes/issuer")
async def quote_issuer(request):
    return await run_operation(request, queries.quote_sheet.quote_issuer)


@bind(router, "invoice.quote.get", "/invoice/quotes/detail")
async def quote_get(request, params: Query[QuoteRefIn]):
    return await run_operation(request, queries.quotes.get_quote, params)


@bind(router, "invoice.quote.create", "/invoice/quotes", status=201)
async def quote_create(request, data: QuoteCreateIn):
    return await run_operation(request, services.quotes.create_quote, data)


@bind(router, "invoice.quote.update", "/invoice/quotes/update")
async def quote_update(request, data: QuoteUpdateIn):
    return await run_operation(request, services.quotes.update_quote, data)


@bind(router, "invoice.quote.accept", "/invoice/quotes/accept")
async def quote_accept(request, data: QuoteDecisionIn):
    return await run_operation(request, services.quotes.accept_quote, data)


@bind(router, "invoice.quote.reject", "/invoice/quotes/reject")
async def quote_reject(request, data: QuoteDecisionIn):
    return await run_operation(request, services.quotes.reject_quote, data)


@bind(router, "invoice.quote.mark_sent", "/invoice/quotes/mark_sent")
async def quote_mark_sent(request, data: QuoteDecisionIn):
    return await run_operation(request, services.quotes.mark_quote_sent, data)


@bind(router, "invoice.quote.pdf", "/invoice/quotes/pdf")
async def quote_pdf(request, params: Query[QuoteRefIn]):
    return await run_operation(request, queries.quote_documents.quote_pdf, params)


@bind(router, "invoice.quote.page", "/invoice/quotes/page", openapi_extra=PAGE_RESPONSE)
async def quote_page(request, params: Query[QuoteRefIn]):
    return framed_page(await run_operation(request, queries.pages.page_of_quote, params))


@bind(router, "invoice.quote.convert", "/invoice/quotes/convert")
async def quote_convert(request, data: QuoteConvertIn):
    return await run_operation(request, services.quote_conversion.convert_quote, data)


@bind(router, "invoice.quote_email.list", "/invoice/quote_emails")
async def quote_email_list(request, params: Query[QuoteEmailListIn]):
    return await run_operation(request, queries.emails.list_quote_emails, params)


@bind(router, "invoice.quote_email.copy", "/invoice/quote_emails/copy")
async def quote_email_copy(request, params: Query[QuoteEmailCopyIn]):
    return await run_operation(request, queries.email_copies.quote_email_copy, params)


@bind(router, "invoice.quote_email.send", "/invoice/quote_emails/send")
async def quote_email_send(request, data: SendQuoteEmailIn):
    return await run_operation(request, services.emails.send_quote_email, data)


@bind(router, "invoice.quote_numbering.get", "/invoice/quote_numbering")
async def quote_numbering_get(request):
    return await run_operation(request, queries.quote_numbering.get_quote_numbering)


@bind(router, "invoice.quote_numbering.update", "/invoice/quote_numbering")
async def quote_numbering_update(request, data: QuoteNumberingIn):
    return await run_operation(request, services.quote_numbering.update_quote_numbering, data)


# The templates of quotes and invoices


@bind(router, "invoice.template.list", "/invoice/templates")
async def template_list(request):
    return await run_operation(request, queries.document_templates.list_templates)


@bind(router, "invoice.template.get", "/invoice/templates/detail")
async def template_get(request, params: Query[TemplateRefIn]):
    return await run_operation(request, queries.document_templates.get_template, params)


@bind(router, "invoice.template.create", "/invoice/templates", status=201)
async def template_create(request, data: TemplateCreateIn):
    return await run_operation(request, services.document_templates.create_template, data)


@bind(router, "invoice.template.update", "/invoice/templates/update")
async def template_update(request, data: TemplateUpdateIn):
    return await run_operation(request, services.document_templates.update_template, data)


@bind(router, "invoice.template.delete", "/invoice/templates/delete")
async def template_delete(request, data: TemplateRefIn):
    return await run_operation(request, services.document_templates.delete_template, data)


# The logo's file comes in base64, more than Django's ceiling for any other view.
@bind(router, "invoice.template.logo_set", "/invoice/templates/logo")
@decorate_view(accept_body_up_to(MAX_UPLOAD_BODY))
async def template_logo_set(request, data: TemplateLogoIn):
    return await run_operation(request, services.document_template_logo.logo_set, data)


@bind(router, "invoice.template.logo_remove", "/invoice/templates/logo/remove")
async def template_logo_remove(request, data: TemplateRefIn):
    return await run_operation(request, services.document_template_logo.logo_remove, data)


@bind(router, "invoice.record.get", "/invoice/records/name")
async def record_name(request, params: Query[RecordRefIn]):
    return await run_operation(request, queries.records.get_record, params)
