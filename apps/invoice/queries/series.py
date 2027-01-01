"""Series (INVOICE-F11–F13): the list, one series, the number its next document will carry and what a series is born
with on its first use.
"""

from django.db.models import BooleanField, Case, Exists, ExpressionWrapper, F, OuterRef, Q, QuerySet
from django.db.models.functions import Abs
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import operation

from apps.invoice import fiscal
from apps.invoice.models import FACTORY_SERIES_NAMES, Invoice, InvoiceSeries
from apps.invoice.platform_series import platform_codes, refuse_platform_series
from apps.invoice.queries.rows import _page
from apps.invoice.schemas.series import (
    SeriesDetailOut,
    SeriesListIn,
    SeriesPage,
    SeriesPeekIn,
    SeriesPeekOut,
    SeriesPreviewIn,
)
from apps.tax.queries.jurisdiction import business_today
from base.text_search import contains_text, shown_text

SERIES_NOT_FOUND = _("This numbering series does not exist.")


SAME_NUMBERS = _(
    "The %(code)s series already numbers like this (%(number)s): choose another prefix or another format."
)


#: The code each kind of document is numbered in, and the type a series born for it takes.
TICKET, FULL, RECTIFYING = "TICKET", "FACT", "RECT"
FACTORY_TYPES = {TICKET: "F2", FULL: "F1", RECTIFYING: "R1"}


def business_series(ctx: OperationContext) -> QuerySet[InvoiceSeries]:
    """The series the business keeps: all of them but the ones erplora.com numbers."""
    return InvoiceSeries.objects.exclude(code__in=platform_codes(ctx.scope))


def series_started(series: InvoiceSeries) -> bool:
    """The series numbered a document: its prefix, format and next number are frozen (the number is part of
    the VeriFactu chain). A series that starts at a later number, to continue another system, has not until its
    first document. A list annotates it as ``started``; a single series asks."""
    started = getattr(series, "started", None)
    if started is None:
        started = Invoice.objects.filter(series=series).exists()
    return started


def shown_series_name() -> Case:
    """``display_name`` in SQL, in the active language, so that the list searches and sorts by the name it shows."""
    return shown_text(
        "name", ((Q(code=code, name=stored), label) for code, (stored, label) in FACTORY_SERIES_NAMES.items())
    )


def series_row(series: InvoiceSeries) -> dict:
    """A ``SeriesOut``: the series, with the prefix its numbers carry, and the number its next document will have."""
    return {
        "id": series.id,
        "code": series.code,
        "name": series.name,
        "display_name": series.display_name,
        "invoice_type": series.invoice_type,
        "year": series.year,
        "prefix": series.prefix or series.code,
        "format": series.format,
        "current_number": series.current_number,
        "next_number": fiscal.render_number(
            series.format,
            prefix=series.prefix,
            code=series.code,
            year=series.year,
            seq=series.current_number + 1,
        ),
        "format_locked": series_started(series),
        "is_active": series.is_active,
        "is_default": series.is_default,
    }


@operation(
    "invoice.series.list",
    kind="query",
    permission="invoice.view_invoice",
    input=SeriesListIn,
    output=SeriesPage,
    ai={
        "asks": {
            "en": (
                "which numbering series do we have?",
                "list this year's invoice series",
            ),
            "es": (
                "¿qué series de numeración tenemos?",
                "enséñame las series de facturas de este año",
                "¿qué prefijos usan nuestras series?",
            ),
        },
        "description": "List the numbering series (this year's first): code, name, type, year, prefix, format, the "
        "current number and the number the next document will carry. Search by code or name."
    },
)
def list_series(ctx: OperationContext, params: SeriesListIn) -> dict:
    """List the numbering series, this year's first: code, name, type, year, prefix, format, the current number and the
    number the next document will carry. Search by code or name."""
    series = business_series(ctx).annotate(
        started=Exists(Invoice.objects.filter(series=OuterRef("pk"))), shown_name=shown_series_name()
    )
    if params.search:
        text = params.search.strip()
        series = series.filter(contains_text(text, "code", "name", "shown_name"))
    exact = {
        "code": params.code.strip().upper() if params.code else None,
        "invoice_type": params.invoice_type,
        "year": params.year,
        "is_active": params.is_active,
        "is_default": params.is_default,
    }
    series = series.filter(
        **{field: value for field, value in exact.items() if value is not None}
    )
    sort = "shown_name" if params.sort == "name" else params.sort
    column = F(sort).desc() if params.dir == "desc" else F(sort).asc()
    series = series.order_by(column, F("year").desc(), "code", "id")
    return _page(series, params, series_row)


def find_series(ctx: OperationContext, series_id, code: str | None, year: int | None) -> InvoiceSeries:
    if series_id is not None:
        series = InvoiceSeries.objects.filter(pk=series_id).first()
    else:
        series = InvoiceSeries.objects.filter(
            code=(code or "").strip().upper(), year=year or business_today().year
        ).first()
    if series is None:
        raise NotFound(str(SERIES_NOT_FOUND), code="invoice.series_not_found")
    # Its counter in the Hub stays at 0: the number it would say is one erplora.com gave long ago.
    refuse_platform_series(ctx.scope, series.code)
    return series


@operation(
    "invoice.series.peek_next",
    kind="query",
    permission="invoice.view_invoice",
    input=SeriesPeekIn,
    output=SeriesPeekOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "what number will the next invoice get?",
                "which number comes next in the FACT series?",
            ),
            "es": (
                "¿qué número llevará la próxima factura?",
                "¿cuál es el siguiente número de la serie FACT?",
            ),
        },
        "description": "Preview the number the next document of a series (by its code, this year, or its id) will "
        "carry, written with its own format, WITHOUT using it; and whether its format can still change."
    },
)
def peek_next(ctx: OperationContext, params: SeriesPeekIn) -> dict:
    """Preview the number the next document of a series will carry, written with its format, without using it. The
    series is named by its code (this year) or its id; it also says whether its format can still change."""
    return peek_of(find_series(ctx, params.series_id, params.code, params.year))


def peek_of(series: InvoiceSeries) -> dict:
    row = series_row(series)
    return {
        "series_id": series.id,
        "code": series.code,
        "year": series.year,
        "next_sequence": series.current_number + 1,
        "next_number": row["next_number"],
        "format_locked": row["format_locked"],
    }


@operation(
    "invoice.series.preview",
    kind="query",
    permission="invoice.manage_series",
    input=SeriesPreviewIn,
    output=SeriesPeekOut,
)
def preview_next(ctx: OperationContext, params: SeriesPreviewIn) -> dict:
    """The number the next document of a series would get with a prefix, a format and a next number still to be saved: it
    neither uses the number nor saves anything. A series that already numbered a document answers its own, which a change
    would not move."""
    series = find_series(ctx, params.series_id, None, None)
    if series_started(series):
        return peek_of(series)
    return {
        "series_id": series.id,
        "code": series.code,
        "year": series.year,
        "next_sequence": params.next_number,
        "next_number": fiscal.render_number(
            params.format, prefix=params.prefix, code=series.code, year=series.year, seq=params.next_number
        ),
        "format_locked": False,
    }


@operation(
    "invoice.series.get",
    kind="query",
    permission="invoice.view_invoice",
    input=SeriesPeekIn,
    output=SeriesDetailOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "show me this year's FACT series",
                "give me the details of the RECT series",
            ),
            "es": (
                "enséñame la serie FACT de este año",
                "¿cómo es la serie RECT?",
                "dame el detalle de la serie RECT",
            ),
        },
        "description": "Get one numbering series, active or not, by its id or by its code (this year, or the year "
        "said): what the Series screen shows of it (its format, its counter and whether it is active) and how it is "
        "named (code, year and name)."
    },
)
def get_series(ctx: OperationContext, params: SeriesPeekIn) -> dict:
    """Read one numbering series, active or not, by its id or by its code (this year, or the year said). It gives its
    format, its counter, whether it is active and how it is named: as the Series screen's card titles it, with its name
    in the reader's language («FACT · 2026 · Invoices»)."""
    series = find_series(ctx, params.series_id, params.code, params.year)
    with translation.override(ctx.language):
        row = series_row(series)
    return {**row, "label": " · ".join(part for part in (row["code"], str(row["year"]), row["display_name"]) if part)}


def _nearest_years_first(year: int) -> tuple:
    """The order a code's rows are born from in ``year``: its own, then the latest earlier year's, then the earliest
    later one's, so that a series created this year also numbers an invoice dated last year."""
    return ExpressionWrapper(Q(year__gt=year), output_field=BooleanField()).asc(), Abs(F("year") - year).asc()


def default_in(rows: QuerySet[InvoiceSeries], year: int) -> InvoiceSeries | None:
    """The default series of ``year`` among ``rows``: the last one marked up to that year, also while the year has not
    opened it; none when a later year of that same series is no longer it."""
    marked = rows.filter(is_default=True, year__lte=year).order_by("-year").first()
    if marked is None or rows.filter(code=marked.code, year__gt=marked.year, year__lte=year).exists():
        return None
    return marked


def born_series_values(code: str, year: int) -> dict:
    """What the series ``code`` of ``year`` is born with on its first use: name, type, prefix and format (and
    whether it is active or the default one), inherited from its nearest year's, or a factory one's (the code as
    prefix). ``NotFound`` for an unknown code."""
    previous = InvoiceSeries.objects.filter(code=code).order_by(*_nearest_years_first(year)).first()
    if previous is not None:
        return {
            "name": previous.name,
            "invoice_type": previous.invoice_type,
            "prefix": previous.prefix,
            "format": previous.format,
            "is_active": previous.is_active,
            "is_default": default_in(InvoiceSeries.objects.all(), year) == previous,
        }
    if code in FACTORY_TYPES:
        return {
            "name": FACTORY_SERIES_NAMES[code][0],
            "invoice_type": FACTORY_TYPES[code],
            "prefix": code,
        }
    raise NotFound(str(SERIES_NOT_FOUND), code="invoice.series_not_found")


def numbering_in(year: int) -> list[InvoiceSeries]:
    """The series each code numbers with in ``year``: its own of that year, or the one it will be born from on its
    first use (its nearest year's, or a factory one with its code as prefix)."""
    nearest = {
        series.code: series
        for series in InvoiceSeries.objects.order_by("code", *_nearest_years_first(year)).distinct("code")
    }
    factory = (InvoiceSeries(code=code, prefix=code, year=year) for code in FACTORY_TYPES if code not in nearest)
    return [*nearest.values(), *factory]


def refuse_same_numbers(series: InvoiceSeries, *, blame: str | None = None) -> None:
    """The series is what tells two invoices apart: its numbers may not be another series' that year, nor those of one
    that will be born that year. Series that already share them are left as they are."""
    year = series.year
    pattern = fiscal.number_pattern(series.format, prefix=series.prefix, code=series.code, year=year)
    for other in numbering_in(year):
        shape = {"prefix": other.prefix, "code": other.code, "year": year}
        if other.code != series.code and fiscal.number_pattern(other.format, **shape) == pattern:
            message = str(SAME_NUMBERS) % {"code": other.code, "number": fiscal.render_number(other.format, seq=1, **shape)}
            raise Conflict(message, code="invoice.series_numbers_taken", fields={blame: message} if blame else None)


def born_series(code: str, year: int) -> InvoiceSeries:
    """The series ``code`` as ``year`` will open it on its first document, not saved. Refused, as one created by hand
    is, when another series gives its numbers that year."""
    series = InvoiceSeries(code=code, year=year, **born_series_values(code, year))
    refuse_same_numbers(series)
    return series


def next_number_of(code: str, year: int) -> str:
    """The number the next document of the series ``code`` of ``year`` will carry, WITHOUT taking it nor creating
    the series: one not born yet starts at 1, written as it will be born."""
    series = InvoiceSeries.objects.filter(code=code, year=year).first()
    return series_row(series or born_series(code, year))["next_number"]
