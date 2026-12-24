"""The numbering of the quotes (INVOICE-F32): this year's prefix, format and next number, and what a year's counter is
born with. Apart from the invoice series: none of them is read."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.invoice import fiscal
from apps.invoice.models_quote import DEFAULT_PREFIX, QuoteSeries
from apps.invoice.schemas.quote_numbering import QuoteNumberingGetIn, QuoteNumberingOut, QuoteNumberingPreviewIn
from apps.tax.queries.jurisdiction import business_today


def born_quote_series_values() -> dict:
    """What a year's counter is born with: the prefix and the format of the latest one, else PRE and the series'."""
    latest = QuoteSeries.objects.order_by("-year").first()
    if latest is None:
        return {"prefix": DEFAULT_PREFIX, "format": ""}
    return {"prefix": latest.prefix, "format": latest.format}


def quote_number(prefix: str, number_format: str, *, year: int, seq: int) -> str:
    """A quote's number, written as an invoice series writes its own (``{code}`` is the prefix: a quote has no code)."""
    return fiscal.render_number(number_format, prefix=prefix, code=prefix, year=year, seq=seq)


def numbering_row(year: int, values: dict, current_number: int) -> dict:
    return {
        "year": year,
        "prefix": values["prefix"],
        "format": values["format"],
        "next_number": quote_number(values["prefix"], values["format"], year=year, seq=current_number + 1),
    }


def series_row(series: QuoteSeries) -> dict:
    return numbering_row(series.year, {"prefix": series.prefix, "format": series.format}, series.current_number)


@operation(
    "invoice.quote_numbering.get",
    kind="query",
    permission="invoice.view_quote",
    input=QuoteNumberingGetIn,
    output=QuoteNumberingOut,
    ai={
        "asks": {
            "en": (
                "what number will the next quote get?",
                "how are our quotes numbered?",
            ),
            "es": (
                "¿qué número llevará el próximo presupuesto?",
                "¿cómo se numeran los presupuestos?",
            ),
        },
        "description": "This year's numbering of the quotes, apart from the invoice series: its prefix, its format and "
        "the number the next quote will carry, WITHOUT using it.",
    },
)
def get_quote_numbering(ctx: OperationContext, params: QuoteNumberingGetIn) -> dict:
    year = business_today().year
    series = QuoteSeries.objects.filter(year=year).first()
    if series is not None:
        return series_row(series)
    return numbering_row(year, born_quote_series_values(), 0)


@operation(
    "invoice.quote_numbering.preview",
    kind="query",
    permission="invoice.manage_series",
    input=QuoteNumberingPreviewIn,
    output=QuoteNumberingOut,
    ai=INTERNAL,
)
def preview_quote_numbering(ctx: OperationContext, params: QuoteNumberingPreviewIn) -> dict:
    """«Quote numbering»'s next number with the prefix and the format typed in it, WITHOUT using it nor saving anything."""
    year = business_today().year
    current = QuoteSeries.objects.filter(year=year).values_list("current_number", flat=True).first() or 0
    return numbering_row(year, {"prefix": params.prefix, "format": params.format}, current)
