"""Live queries of the invoice app and the events that re-run them after the COMMIT.

A document changes when one is issued, rectified (its status, what is left) or paid; a series and its next
number change when one is created, updated or numbers a document; the book and the gaps, when a document is
issued; a rectification's preview, when a document is issued or rectified or a series changes; its emails, when
one is asked for or ends and when the customer's card changes; the issuer, when it is saved or received; a quote, when
it is made, changed, sent, answered or invoiced, when one of its invoices is rectified and when its customer's card goes or comes back, and its emails as an
invoice's; the quotes' next number, when one is made or their numbering changes; what a typed line starts with, when the
business's territory or a rule of Taxes changes; the templates, when one is saved or deleted and when the business's logo, the one a template
without its own shows, changes, and with them the A4, which shows their look. An invoice and a quote say their template's
name too, and take another when it is deleted.
"""

from live.live_registry import live

from apps.customer import events as customer
from apps.invoice import events as E
from apps.tax.events import RULE_EVENTS
from base.events import BUSINESS_LOGO_CHANGED

live("invoice.invoice.list", on=E.INVOICE_EVENTS)
live("invoice.invoice.get", on=[*E.INVOICE_EVENTS, *E.TEMPLATE_EVENTS])
live("invoice.invoice.by_source", on=E.INVOICE_EVENTS)
# What came in and what is still to be collected (INVOICE-F44, INVOICE-F45).
live("invoice.invoice.revenue", on=E.INVOICE_EVENTS)
live("invoice.invoice.revenue_breakdown", on=E.INVOICE_EVENTS)
# What the documents of the list add up to, what is still to be collected and what is overdue (INVOICE-F16).
live("invoice.invoice.totals", on=E.INVOICE_EVENTS)
live("invoice.invoice.document", on=[*E.INVOICE_EVENTS, *E.TEMPLATE_EVENTS, BUSINESS_LOGO_CHANGED])
# The address proposed is the one on the customer's card.
live(
    "invoice.email.list",
    on=[
        *E.EMAIL_EVENTS,
        customer.CUSTOMER_UPDATED,
        customer.CUSTOMER_MERGED,
        customer.CUSTOMER_DELETED,
        customer.CUSTOMER_ERASED,
        customer.CUSTOMER_RESTORED,
    ],
)
# The rectification's preview: what is left of the invoice and the next number of the rectifying series (INVOICE-F08).
live(
    "invoice.invoice.rectification_preview",
    on=[E.INVOICE_ISSUED, E.INVOICE_RECTIFIED, E.SERIES_CREATED, E.SERIES_UPDATED],
)
# What a typed line starts with follows the business's territory and Taxes' rules (TAX-F11).
live("invoice.invoice.line_defaults", on=RULE_EVENTS)
live("invoice.quote.line_defaults", on=RULE_EVENTS)
# The rates of the items of the catalog on a sheet, while it is written (INVOICE-F47).
live("invoice.invoice.category_rates", on=RULE_EVENTS)
live("invoice.quote.category_rates", on=RULE_EVENTS)
live("invoice.series.list", on=E.SERIES_EVENTS)
live("invoice.series.peek_next", on=E.SERIES_EVENTS)
live("invoice.series.preview", on=E.SERIES_EVENTS)
live("invoice.numbering.status", on=E.SERIES_EVENTS)
live("invoice.numbering.gaps", on=[E.INVOICE_ISSUED])
live("invoice.numbering.allocations", on=[E.INVOICE_ISSUED])
live("invoice.issuer.get", on=[E.ISSUER_UPDATED])
live("invoice.quote.issuer", on=[E.ISSUER_UPDATED])
live("invoice.quote.list", on=[*E.QUOTE_EVENTS, E.INVOICE_RECTIFIED])
# The card a quote goes on with leaves it when it is deleted or erased, and comes back when it is restored.
live(
    "invoice.quote.get",
    on=[
        *E.QUOTE_EVENTS,
        E.INVOICE_RECTIFIED,
        *E.TEMPLATE_EVENTS,
        customer.CUSTOMER_MERGED,
        customer.CUSTOMER_DELETED,
        customer.CUSTOMER_ERASED,
        customer.CUSTOMER_RESTORED,
    ],
)
live(
    "invoice.quote_email.list",
    on=[
        *E.QUOTE_EMAIL_EVENTS,
        customer.CUSTOMER_UPDATED,
        customer.CUSTOMER_MERGED,
        customer.CUSTOMER_DELETED,
        customer.CUSTOMER_ERASED,
        customer.CUSTOMER_RESTORED,
    ],
)
# A new quote takes the next number; the numbering's own change, its prefix or its format.
live("invoice.quote_numbering.get", on=[E.QUOTE_CREATED, E.QUOTE_NUMBERING_UPDATED])
live("invoice.quote_numbering.preview", on=[E.QUOTE_CREATED, E.QUOTE_NUMBERING_UPDATED])
live("invoice.template.list", on=[*E.TEMPLATE_EVENTS, BUSINESS_LOGO_CHANGED])
live("invoice.template.get", on=[*E.TEMPLATE_EVENTS, BUSINESS_LOGO_CHANGED])
