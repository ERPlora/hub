"""The numbering (INVOICE-F14, F15): whether this year's series are set up, its gaps and the book of numbers handed
out.
"""

from django.db.models import F, Window
from django.db.models.functions import Lag
from live.context import OperationContext
from live.operations import operation

from apps.invoice.models import Invoice
from apps.invoice.queries.rows import _page
from apps.invoice.queries.series import business_series
from apps.invoice.schemas.numbering import (
    AllocationPage,
    AllocationsIn,
    GapPage,
    GapsIn,
    NumberingStatusIn,
    NumberingStatusOut,
)
from base.text_search import contains_text
from apps.tax.queries.jurisdiction import business_today


@operation(
    "invoice.numbering.status",
    kind="query",
    permission="invoice.view_invoice",
    input=NumberingStatusIn,
    output=NumberingStatusOut,
)
def numbering_status(ctx: OperationContext, params: NumberingStatusIn) -> dict:
    """Whether this year's invoice numbering is set up: how many ordinary (F1–F3), rectifying (R1–R5) and default series
    the year has. Nothing has to be done for the numbering to work: the series are created on their own with the
    first sale, so configured false does not mean something is left to do. A series is created by hand only to change
    the prefix or the format, or to continue another system's numbering, on /invoice/series before the first sale."""
    year = business_today().year
    own = business_series(ctx)
    this_year = own.filter(year=year)
    ordinary = this_year.filter(invoice_type__in=("F1", "F2", "F3")).count()
    rectifying = this_year.filter(invoice_type__startswith="R").count()
    return {
        "fiscal_year": year,
        "ordinary_series": ordinary,
        "rectifying_series": rectifying,
        "default_series": this_year.filter(is_default=True).count(),
        "total_series": own.count(),
        "configured": ordinary > 0 and rectifying > 0,
    }


@operation(
    "invoice.numbering.gaps",
    kind="query",
    permission="invoice.view_invoice",
    input=GapsIn,
    output=GapPage,
    expose_api=True,
)
def numbering_gaps(ctx: OperationContext, params: GapsIn) -> dict:
    """List the gaps of the invoice numbering: one row per missing stretch inside a series and year. Each says the
    number it follows, the first missing, the next recorded and how many are missing; an empty list means the numbering
    is correlative."""
    documents = Invoice.objects.all()
    if params.code:
        documents = documents.filter(series_code=params.code.strip().upper())
    if params.year:
        documents = documents.filter(year=params.year)
    with_previous = documents.annotate(
        previous=Window(
            Lag("sequence"),
            partition_by=[F("series_code"), F("year")],
            order_by=F("sequence").asc(),
        )
    )
    gaps = (
        with_previous.filter(previous__isnull=False, sequence__gt=F("previous") + 1)
        .order_by("series_code", "year", "sequence")
        .values("series_code", "year", "sequence", "previous")
    )
    total = len(gaps)
    rows = [
        {
            "series_code": gap["series_code"],
            "year": gap["year"],
            "after_sequence": gap["previous"],
            "missing_from": gap["previous"] + 1,
            "next_recorded": gap["sequence"],
            "missing_count": gap["sequence"] - gap["previous"] - 1,
        }
        for gap in list(gaps)[params.offset : params.offset + params.limit]
    ]
    return {
        "rows": rows,
        "total": total,
        "limit": params.limit,
        "offset": params.offset,
    }


def _allocation(invoice: Invoice) -> dict:
    return {
        "series_code": invoice.series_code,
        "year": invoice.year,
        "sequence": invoice.sequence,
        "number": invoice.number,
        "invoice_id": invoice.id,
        "invoice_type": invoice.invoice_type,
        "issued_at": invoice.issued_at,
    }


@operation(
    "invoice.numbering.allocations",
    kind="query",
    permission="invoice.view_invoice",
    input=AllocationsIn,
    output=AllocationPage,
    expose_api=True,
)
def allocations(ctx: OperationContext, params: AllocationsIn) -> dict:
    """List the numbering book: one row per number handed out, by series, year and sequence, with the number written and
    the invoice behind it. Search by number or series code; invoice.numbering.gaps lists the numbers missing."""
    documents = Invoice.objects.all()
    if params.search:
        text = params.search.strip()
        documents = documents.filter(contains_text(text, "number", "series_code"))
    if params.code:
        documents = documents.filter(series_code=params.code.strip().upper())
    if params.year:
        documents = documents.filter(year=params.year)
    return _page(
        documents.order_by("series_code", "year", "sequence", "id"), params, _allocation
    )
