"""The numbering of the quotes (INVOICE-F32): a counter for each year, born on first use with the latest prefix and
format, its next number taken with ``UPDATE … RETURNING`` inside the quote's transaction (the row stays locked until
the COMMIT; a rollback gives the number back). The business changes its prefix and its format at any time: the
quotes already made keep their numbers."""

from django.db.models import F
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import operation
from live.outbox import record_event

from apps.invoice import events, fiscal, numbering_cards
from apps.invoice.models_quote import Quote, QuoteSeries
from apps.invoice.queries.quote_numbering import born_quote_series_values, quote_number, series_row
from apps.invoice.schemas.quote_numbering import QuoteNumberingIn, QuoteNumberingOut
from apps.invoice.services.writes import _today, actor

NUMBER_TAKEN = _("The number %(number)s already exists: change the format of the quote numbering.")
NUMBER_TOO_LONG = _("The numbers would not fit in 60 characters: shorten the prefix or the format.")


def quote_series_of_year(year: int, ctx: OperationContext) -> QuoteSeries:
    """The counter of ``year``, born on its first use."""
    existing = QuoteSeries.objects.filter(year=year).first()
    if existing is not None:
        return existing
    born = QuoteSeries(year=year, updated_by=actor(ctx), **born_quote_series_values())
    QuoteSeries.objects.bulk_create([born], ignore_conflicts=True)
    return QuoteSeries.objects.get(year=year)


def take_quote_number(series: QuoteSeries) -> tuple[int, str]:
    """The next number of ``series``; one another quote already has (its format changed) is refused."""
    series.current_number = F("current_number") + 1
    series.save(update_fields=["current_number", "updated_at"])
    sequence = series.current_number
    number = quote_number(series.prefix, series.format, year=series.year, seq=sequence)
    if Quote.objects.filter(number=number).exists():
        raise Conflict(str(NUMBER_TAKEN) % {"number": number}, code="invoice.quote_number_taken")
    return sequence, number


@operation(
    "invoice.quote_numbering.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="invoice.manage_series",
    input=QuoteNumberingIn,
    output=QuoteNumberingOut,
    ai={
        "asks": {
            "en": (
                "our quotes should start with the OF prefix",
                "number the quotes as OF/2026/001",
                "begin the estimate numbers with OFE",
            ),
            "es": (
                "que los presupuestos empiecen por OF",
                "cambia el prefijo de los presupuestos a OFE",
            ),
        },
        "description": "Change the numbering of the quotes (never an invoice series): its prefix and its format, as an "
        "invoice series' (with {year} and {seq}). Only what is sent changes; it numbers the quotes made from now on, "
        "and the next years start at 1 with it.",
        "risk": "normal",
        "summary": numbering_cards.changed_quotes,
    },
)
def update_quote_numbering(ctx: OperationContext, data: QuoteNumberingIn) -> dict:
    """Change the numbering of the quotes (never an invoice series), only in what is sent: its prefix and its format,
    with {year} and {seq}. It numbers the quotes made from now on, and each new year starts at 1."""
    series = QuoteSeries.objects.select_for_update().get(pk=quote_series_of_year(_today().year, ctx).pk)
    wanted = {"prefix": data.prefix, "format": data.format}
    changes = {field: value for field, value in wanted.items() if value is not None and getattr(series, field) != value}
    for field, value in changes.items():
        setattr(series, field, value)
    if changes and not fiscal.number_fits(series.format, prefix=series.prefix, code=series.prefix, year=series.year):
        blame = "format" if "format" in changes else "prefix"
        raise InvalidPayload(str(NUMBER_TOO_LONG), fields={blame: str(NUMBER_TOO_LONG)})
    if changes:
        series.updated_by = actor(ctx)
        series.save(update_fields=[*changes, "updated_by", "updated_at"])
        record_event(ctx, events.QUOTE_NUMBERING_UPDATED, {"year": series.year, "fields": sorted(changes)})
    return series_row(series)
