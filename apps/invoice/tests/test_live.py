"""Live queries of the invoice app: which events re-run which query, and every event cited is emitted."""

from pathlib import Path

from live.live_registry import live_registry

from apps.customer import events as customer_events
from apps.invoice import events
from apps.tax import events as tax_events
from base import events as base_events

EVENTS_SOURCE = Path(events.__file__).read_text()
TAX_EVENTS_SOURCE = Path(tax_events.__file__).read_text()
CUSTOMER_EVENTS_SOURCE = Path(customer_events.__file__).read_text()
BASE_EVENTS_SOURCE = Path(base_events.__file__).read_text()
INVOICE = [
    "invoice.invoice.issued",
    "invoice.invoice.rectified",
    "invoice.invoice.paid",
]
SERIES = ["invoice.series.created", "invoice.series.updated", "invoice.invoice.issued"]
QUOTES = [
    "invoice.quote.created",
    "invoice.quote.updated",
    "invoice.quote.accepted",
    "invoice.quote.rejected",
    "invoice.quote.invoiced",
    "invoice.quote.sent",
]
# The rectification's preview: what is left of the invoice and the next number of the rectifying series (INVOICE-F08).
PREVIEW = [
    "invoice.invoice.issued",
    "invoice.invoice.rectified",
    "invoice.series.created",
    "invoice.series.updated",
]
# The emails of an invoice, and the address proposed: the one on the customer's card.
EMAILS = [
    "invoice.email.requested",
    "invoice.email.sent",
    "invoice.email.failed",
    "customer.customer.updated",
    "customer.customer.merged",
    "customer.customer.deleted",
    "customer.customer.erased",
    "customer.customer.restored",
]
# The emails of a quote, and the address proposed: the one on the customer's card.
QUOTE_EMAILS = [
    "invoice.quote_email.requested",
    "invoice.quote_email.sent",
    "invoice.quote_email.failed",
    *EMAILS[3:],
]
# What a typed line starts with follows the business's territory and Taxes' rules (TAX-F11).
TAX_RULES = [
    "tax.rule.created",
    "tax.rule.ended",
    "tax.rule.deactivated",
    "tax.rule.activated",
    "tax.settings.updated",
]
# A document says its template by its name, and another one when that is deleted (INVOICE-F39).
TEMPLATE_KEPT = ["invoice.template.saved", "invoice.template.deleted"]
# A template without a logo of its own shows the business's, and so does the A4 of its documents (INVOICE-F39).
TEMPLATES = [*TEMPLATE_KEPT, "base.business.logo_changed"]


def invoice_queries():
    return {
        name: on
        for name, on in live_registry.subscribable.items()
        if name.startswith("invoice.")
    }


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_each_query_and_its_events():
    assert invoice_queries() == {
        "invoice.invoice.list": INVOICE,
        "invoice.invoice.get": [*INVOICE, *TEMPLATE_KEPT],
        "invoice.invoice.by_source": INVOICE,
        "invoice.invoice.revenue": INVOICE,
        "invoice.invoice.revenue_breakdown": INVOICE,
        "invoice.invoice.totals": INVOICE,
        "invoice.invoice.document": [*INVOICE, *TEMPLATES],
        "invoice.email.list": EMAILS,
        "invoice.invoice.rectification_preview": PREVIEW,
        "invoice.invoice.line_defaults": TAX_RULES,
        "invoice.quote.line_defaults": TAX_RULES,
        "invoice.invoice.category_rates": TAX_RULES,
        "invoice.quote.category_rates": TAX_RULES,
        "invoice.series.list": SERIES,
        "invoice.series.peek_next": SERIES,
        "invoice.series.preview": SERIES,
        "invoice.numbering.status": SERIES,
        "invoice.numbering.gaps": ["invoice.invoice.issued"],
        "invoice.numbering.allocations": ["invoice.invoice.issued"],
        "invoice.issuer.get": ["invoice.issuer.updated"],
        "invoice.quote.issuer": ["invoice.issuer.updated"],
        "invoice.quote.list": [*QUOTES, "invoice.invoice.rectified"],
        # The card a quote goes on with: merged, deleted, erased or restored (INVOICE-F35).
        "invoice.quote.get": [*QUOTES, "invoice.invoice.rectified", *TEMPLATE_KEPT, *EMAILS[4:]],
        "invoice.quote_email.list": QUOTE_EMAILS,
        "invoice.quote_numbering.get": ["invoice.quote.created", "invoice.quote_numbering.updated"],
        "invoice.quote_numbering.preview": ["invoice.quote.created", "invoice.quote_numbering.updated"],
        "invoice.template.list": TEMPLATES,
        "invoice.template.get": TEMPLATES,
    }


def test_every_event_is_a_literal_of_events_py():
    # Invoicing's own events, those of Taxes and Customers (requirements) and the business's logo, each a literal of its
    # app's events.py.
    sources = {
        "invoice": EVENTS_SOURCE,
        "tax": TAX_EVENTS_SOURCE,
        "customer": CUSTOMER_EVENTS_SOURCE,
        "base": BASE_EVENTS_SOURCE,
    }
    for on in invoice_queries().values():
        for event in on:
            assert f'"{event}"' in sources[event.partition(".")[0]], event


def test_a_tax_rule_or_the_territory_re_runs_only_the_rates_a_sheet_reads():
    affected = {
        name
        for name in live_registry.affected(["tax.settings.updated"])
        if name.startswith("invoice.")
    }
    assert affected == {
        "invoice.invoice.line_defaults",
        "invoice.quote.line_defaults",
        "invoice.invoice.category_rates",
        "invoice.quote.category_rates",
    }


def test_issuing_re_runs_the_lists_the_series_and_the_book_but_not_the_issuer():
    affected = {
        name
        for name in live_registry.affected([events.INVOICE_ISSUED])
        if name.startswith("invoice.")
    }
    assert affected == set(invoice_queries()) - {
        "invoice.issuer.get",
        "invoice.quote.issuer",
        "invoice.invoice.line_defaults",
        "invoice.quote.line_defaults",
        "invoice.invoice.category_rates",
        "invoice.quote.category_rates",
        "invoice.email.list",
        "invoice.quote_email.list",
        "invoice.quote.list",
        "invoice.quote.get",
        "invoice.quote_numbering.get",
        "invoice.quote_numbering.preview",
        "invoice.template.list",
        "invoice.template.get",
    }


def test_a_quote_re_runs_the_quotes_and_a_new_one_their_next_number():
    def affected(event: str) -> set[str]:
        return {name for name in live_registry.affected([event]) if name.startswith("invoice.")}

    numbering = {"invoice.quote_numbering.get", "invoice.quote_numbering.preview"}
    assert affected(events.QUOTE_CREATED) == {"invoice.quote.list", "invoice.quote.get", *numbering}
    for event in (events.QUOTE_UPDATED, events.QUOTE_ACCEPTED, events.QUOTE_REJECTED, events.QUOTE_SENT):
        assert affected(event) == {"invoice.quote.list", "invoice.quote.get"}, event
    assert affected(events.QUOTE_NUMBERING_UPDATED) == numbering


def test_paying_re_runs_only_what_shows_a_document():
    affected = {
        name
        for name in live_registry.affected([events.INVOICE_PAID])
        if name.startswith("invoice.")
    }
    assert affected == {
        "invoice.invoice.list",
        "invoice.invoice.get",
        "invoice.invoice.by_source",
        "invoice.invoice.document",
        # What is still to be collected.
        "invoice.invoice.revenue",
        "invoice.invoice.revenue_breakdown",
        "invoice.invoice.totals",
    }


def test_a_template_re_runs_what_says_it_or_shows_its_look_and_the_business_s_logo_only_the_look():
    def affected(event: str) -> set[str]:
        return {name for name in live_registry.affected([event]) if name.startswith("invoice.")}

    look = {"invoice.template.list", "invoice.template.get", "invoice.invoice.document"}
    for event in TEMPLATE_KEPT:
        assert affected(event) == {*look, "invoice.invoice.get", "invoice.quote.get"}, event
    assert affected("base.business.logo_changed") == look
