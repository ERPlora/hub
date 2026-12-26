"""Quotes (INVOICE-F31): the list and one quote, and how a quote reads as an output. Expired is read, never kept: a
pending quote whose validity has passed."""

import datetime as dt
from decimal import Decimal

from babel.numbers import get_currency_precision
from django.db.models import Case, F, Q, Value, When
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.invoice.line_kinds import with_subtotals
from apps.invoice.models_quote import Quote
from apps.invoice.queries.document_templates import template_link
from apps.invoice.queries.ownership import openable
from apps.invoice.queries.rows import _page
from apps.invoice.schemas.quotes import QuoteListIn, QuoteOut, QuotePage, QuoteRefIn
from apps.tax.queries.jurisdiction import business_today
from apps.tax.queries.resolution import resolve_tax
from base.text_search import contains_text

QUOTE_NOT_FOUND = _("Quote not found.")
EXPIRED = "expired"


def is_expired(quote: Quote) -> bool:
    return quote.status == Quote.Status.PENDING and quote.valid_until < business_today()


def expired() -> Q:
    return Q(status=Quote.Status.PENDING, valid_until__lt=business_today())


def live_card(quote: Quote):
    """The card ``quote`` goes on with: its own or, merged into another, the one that stays; ``None`` without one or once
    it is deleted or erased, when the quote only keeps the name."""
    card = quote.customer
    if card is not None and card.merged_into is not None:
        card = card.merged_into
    return card if card is not None and card.deleted_at is None else None


def shown_status_order() -> Case:
    """``shown_status`` in the database, to sort by."""
    return Case(When(expired(), then=Value(EXPIRED)), default=F("status"))


def quote_row(quote: Quote) -> dict:
    expired = is_expired(quote)
    card = live_card(quote)
    return {
        "id": quote.id,
        "number": quote.number,
        "status": quote.status,
        "expired": expired,
        "shown_status": EXPIRED if expired else quote.status,
        "date": quote.date,
        "valid_until": quote.valid_until,
        "customer_id": card.id if card is not None else None,
        "customer_name": quote.customer_name,
        "base_amount": quote.base_amount,
        "tax_amount": quote.tax_amount,
        "total_amount": quote.total_amount,
        "currency": quote.currency,
        "currency_decimals": get_currency_precision(quote.currency),
    }


def _invoices(ctx: OperationContext, quote: Quote) -> list[dict]:
    """The invoices issued from a quote, the oldest first, each saying whether the caller may open it."""
    invoices = list(quote.invoices.order_by("id").values("id", "number"))
    opens = openable(ctx, [invoice["id"] for invoice in invoices])
    return [{**invoice, "can_open": invoice["id"] in opens} for invoice in invoices]


def _rates_now(lines: list[dict], on: dt.date | None = None) -> list[Decimal | None]:
    """The rate the tax category of each of ``lines`` has now for a document dated ``on`` (today unless said); none for a
    line without one or whose category has no rule that day."""
    rules = {key: resolve_tax(category_key=key, on=on) for key in {line["tax_category_key"] for line in lines} if key}
    found = [rules.get(line["tax_category_key"]) for line in lines]
    return [rule.root.rate_pct if rule else None for rule in found]


def with_rates_now(lines: list[dict], date: dt.date) -> list[dict]:
    """``lines`` of a quote dated ``date`` with the rate each item takes if the quote is saved now, by the rule on its
    date, and if it is invoiced now, by today's."""
    pairs = zip(_rates_now(lines, date), _rates_now(lines), strict=True)
    return [{**line, "current_tax_rate": saved, "invoice_tax_rate": invoiced} for line, (saved, invoiced) in zip(lines, pairs, strict=True)]


def quote_detail(ctx: OperationContext, quote: Quote) -> dict:
    lines = quote.lines.order_by("position", "id").values(
        "position",
        "kind",
        "description",
        "quantity",
        "unit_price",
        "tax_rate",
        "base_amount",
        "tax_amount",
        "total_amount",
        "invoiced_quantity",
        "tax_category_key",
        "product_id",
        "service_id",
    )
    return {
        **quote_row(quote),
        "customer_contact": quote.customer_contact,
        "notes": quote.notes,
        "lines": with_subtotals(with_rates_now(list(lines), quote.date)),
        "blocks": quote.blocks,
        "decided_at": quote.decided_at,
        "decided_by": quote.decided_by,
        "created_at": quote.created_at,
        "created_by": quote.created_by,
        "invoices": _invoices(ctx, quote),
        "template": template_link(quote.template),
    }


def find_quote(quote_id, number: str | None, *, lock: bool = False) -> Quote:
    quotes = Quote.objects.select_for_update() if lock else Quote.objects.all()
    found = quotes.filter(pk=quote_id) if quote_id is not None else quotes.filter(number__iexact=number)
    quote = found.first()
    if quote is None:
        raise NotFound(str(QUOTE_NOT_FOUND), code="invoice.quote_not_found")
    return quote


@operation(
    "invoice.quote.list",
    kind="query",
    permission="invoice.view_quote",
    input=QuoteListIn,
    output=QuotePage,
    ai={
        "asks": {
            "en": (
                "which quotes has the customer not answered yet?",
                "show me Reformas Lema's quotes",
                "which quotes have expired?",
            ),
            "es": (
                "¿qué presupuestos tenemos pendientes?",
                "enséñame los presupuestos de Reformas Lema",
                "¿qué presupuestos han caducado?",
                "¿qué presupuestos no nos han contestado todavía?",
            ),
        },
        "description": "List the quotes, newest first: number, customer, date, validity, total and status (draft, "
        "not sent yet; pending, sent and waiting for the customer's answer; accepted, rejected, partially_invoiced (some of "
        "it invoiced, some left) or invoiced; expired is "
        "a pending one past its validity, which the pending filter brings too). Search by number or customer's name; "
        "filter by status, customer card and dates.",
    },
)
def list_quotes(ctx: OperationContext, params: QuoteListIn) -> dict:
    quotes = Quote.objects.select_related("customer__merged_into")
    if params.search:
        quotes = quotes.filter(contains_text(params.search.strip(), "number", "customer_name"))
    if params.status == EXPIRED:
        quotes = quotes.filter(expired())
    elif params.status:
        quotes = quotes.filter(status=params.status)
    exact = {"customer_id": params.customer_id, "date__gte": params.date_from, "date__lte": params.date_to}
    quotes = quotes.filter(**{field: value for field, value in exact.items() if value is not None})
    column = shown_status_order() if params.sort == "status" else F(params.sort)
    column = column.desc() if params.dir == "desc" else column.asc()
    return _page(quotes.order_by(column, "-date", "-sequence", "-id"), params, quote_row)


@operation(
    "invoice.quote.get",
    kind="query",
    permission="invoice.view_quote",
    input=QuoteRefIn,
    output=QuoteOut,
    ai={
        "asks": {
            "en": (
                "show me quote PRE-2026-000001",
                "what does quote PRE-2026-000002 include?",
            ),
            "es": (
                "enséñame el presupuesto PRE-2026-000001",
                "¿qué lleva el presupuesto PRE-2026-000002?",
            ),
        },
        "description": "Get one quote by its number (or its id): customer, date, validity, its lines with their "
        "amounts, base, tax, total, notes, status (and whether it expired) and who made it.",
    },
)
def get_quote(ctx: OperationContext, params: QuoteRefIn) -> dict:
    return quote_detail(ctx, find_quote(params.quote_id, params.number))
