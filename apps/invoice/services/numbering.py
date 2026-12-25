"""Series and numbers (INVOICE-F11): a series of a year is born on first use, and its next number is taken with
``UPDATE … RETURNING`` inside the document's transaction.
"""

from django.db.models import F
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict

from apps.invoice import fiscal
from apps.invoice.models import Invoice, InvoiceSeries
from apps.invoice.queries.series import born_series
from apps.invoice.services.writes import actor
from base.interpolated import Interpolated

SERIES_NOT_FOUND = _("This numbering series does not exist.")


NUMBER_TAKEN = _(
    "The number %(number)s already exists in series %(code)s: give the series a format with the year."
)


def series_of_year(
    code: str, year: int, ctx: OperationContext | None = None
) -> InvoiceSeries:
    """The series ``code`` of ``year``, born on first use: it inherits name, type, prefix, format and
    being the default one from its nearest year's, the earlier one first (or is a factory one: the code as prefix).
    ``NotFound`` for an unknown code; refused when another series gives its numbers that year."""
    existing = InvoiceSeries.objects.filter(code=code, year=year).first()
    if existing is not None:
        return existing
    series = born_series(code, year)
    series.created_by = actor(ctx) if ctx else ""
    InvoiceSeries.objects.bulk_create([series], ignore_conflicts=True)
    opened = InvoiceSeries.objects.filter(code=code, year=year).first()
    # Not saved: another series was marked the default one of that year meanwhile, so this one opens without being it.
    return opened or series_of_year(code, year, ctx)


def _take_number(series: InvoiceSeries) -> tuple[int, str]:
    """The next number of ``series``: its counter raised with ``UPDATE … RETURNING`` (the row stays locked
    until the COMMIT; a rollback gives the number back). A number the series already has is refused."""
    series.current_number = F("current_number") + 1
    series.save(update_fields=["current_number", "updated_at"])
    sequence = series.current_number
    number = fiscal.render_number(
        series.format,
        prefix=series.prefix,
        code=series.code,
        year=series.year,
        seq=sequence,
    )
    if Invoice.objects.filter(series_code=series.code, number=number).exists():
        raise Conflict(
            Interpolated(NUMBER_TAKEN, number=number, code=series.code),
            code="invoice.number_taken",
        )
    return sequence, number
