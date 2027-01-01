"""The data a block reads. Each source is the list of an app, read whole by its name with the context of whoever asks
(``base.list_reading``): its permission, the app being on and the columns that person may see apply as on its screen.
Reports requires no app and never touches another app's models, nor names one to offer its lists: the assistant is
offered every list of the apps on that the person may read (``offered``), so an app added to the Hub brings its lists.
Its own sources (``SOURCES``) say more of six of them: their name, their order and the filters of their days. Any other
list is a source by the name of its read, with the name its screen gave it and its days (``opening``).

One of its own sources is read in the order its rows were created, so a row that arrives meanwhile goes at the end
instead of shifting the pages. It goes to the isolated function as a CSV: the amounts in units of their
currency (never cents) and the moments on the business's clock, without a zone, so a block groups by the business's
day and hour. Too much data is refused before the calculation, never calculated on half of it."""

import csv
import datetime as dt
import io
import json
from dataclasses import dataclass, field
from decimal import Decimal

from django.apps import apps as installed
from django.utils import timezone
from django.utils.functional import Promise
from django.utils.text import capfirst
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import AppInactive, InvalidPayload, PermissionDenied
from live.meta import module_configs
from live.operations import UnknownOperation, registry
from pydantic import BaseModel

from apps.reports import code_names, record_names
from base import list_reading
from base import operations as platform
from base.apps_on import active_apps
from base.business import business_zone, currency_decimals
from base.entitlement import EntitlementBlocked
from base.usable_operations import offered_to_a_model

#: Rows a source may have at most; its first page's ``total`` says it before anything else is read.
MAX_ROWS = 50_000
#: Bytes a source may weigh at most in the call to the function, which takes 6 MB in all.
MAX_SOURCE_BYTES = 5_000_000
#: Reports reads every row, in its own order: a list's paging and its order are never a filter of a source.
PAGING = frozenset({"limit", "offset", "sort", "dir", "descending"})

TOO_LARGE = _("There is too much data in %(source)s to calculate at once: shorten the period or filter more.")
FORBIDDEN = _("You cannot see %(source)s: ask whoever runs the business for that permission.")
UNAVAILABLE = _("%(source)s are not available: their app is off.")
PERIOD_NOT_READ = _("%(source)s cannot be read for this period: choose a shorter one.")


@dataclass(frozen=True)
class Source:
    key: str
    operation: str
    #: What a sentence calls it, with its article: «the sales»; a list's own name for any other list.
    label: Promise | str
    #: What a chip or a picker calls it: «Sales».
    name: Promise | str
    #: The order its pages are read in: creation, oldest first.
    order: dict
    #: The filters of its list that the report's period sets: its first and last day.
    date_filters: tuple[str, str] | None = None
    #: What the assistant is told it answers, when its label alone does not say it.
    about: str = ""
    #: The other sources whose filters find its rows too, each with those of its filters it takes by another name: the
    #: lines of the sales are those of the sales found, and the sales list's search is their ``sale_search``.
    rows_of: dict[str, dict[str, str]] = field(default_factory=dict)

    @property
    def app(self) -> str:
        return self.operation.split(".", 1)[0]


SOURCES: dict[str, Source] = {
    source.key: source
    for source in (
        Source(
            "sales",
            "sale.sale.list",
            _("the sales"),
            _("Sales"),
            {"sort": "created_at", "dir": "asc"},
            ("date_from", "date_to"),
            about="One row per sale. Its `revenue` is what it counts as sold, as the Sales figures count it: its total "
            "minus what was refunded of it, also in part, and 0 when it was voided. What was sold is the sum of "
            "`revenue`, and the sales sold are those completed or refunded, never the voided. What was refunded is the "
            "sum of `refunded_total`, also of the sales refunded only in part, which stay completed. Its `revenue_base` "
            "and `revenue_tax` are the taxable base and the tax of what it counts as sold, as the Sales figures count "
            "them: what its refunds gave back already taken off, and 0 when it was voided. The taxable base and the tax "
            "of what was sold are the sums of `revenue_base` and of `revenue_tax`, never of `tax_total`, which is the "
            "tax it was charged with what went back left in.",
        ),
        Source(
            "sale_lines",
            "sale.sale_line.list",
            _("the lines of the sales"),
            _("Sales lines"),
            {"sort": "created_at", "dir": "asc"},
            ("date_from", "date_to"),
            about="One row per product or service charged in a sale: what sells the most or the least, by product or "
            "by category. Its `revenue` is what it counts as sold, as the Sales figures count it: its `line_total` minus "
            "its share of what its sale's refunds gave back, also in part, and 0 when its sale was voided. What a "
            "product or a category sold is the sum of `revenue`, and the lines of all the sales add up to what Sales "
            "says was sold. Its `sold_quantity` is how much of it counts as sold, in its unit (kilos for what is sold "
            "by weight): its `quantity` minus what came back with its sale's refunds, and 0 when its sale was voided. "
            "How much of a product or a category was sold is the sum of `sold_quantity`, never of `quantity`.",
            rows_of={"sales": {"search": "sale_search"}},
        ),
        Source("products", "inventory.product.list", _("the products"), _("Products"), {"sort": "created_at"}),
        Source(
            "customers", "customer.customer.list", _("the customers"), _("Customers"), {"sort": "created_at", "descending": False}
        ),
        Source(
            "invoices",
            "invoice.invoice.list",
            _("the invoices"),
            _("Invoices"),
            {"sort": "issued_at", "dir": "asc"},
            ("issue_date_from", "issue_date_to"),
        ),
        Source(
            "cash_sessions",
            "cash_register.session.list",
            _("the cash register sessions"),
            _("Cash register sessions"),
            {"sort": "opened_at", "dir": "asc"},
            ("opened_from", "opened_to"),
        ),
    )
}


class SourceRefused(Exception):
    """A source that cannot be read for this block: ``code`` is the block's error, ``message`` what the person reads."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class SourceData:
    key: str
    rows: int
    content: str
    #: Its bytes in the call to the function, as JSON writes it there.
    size: int


def source_key(key: str) -> str | None:
    """The key a source is kept by: one of Reports' own, also by the name of its list; any other list, by the name of
    its read; ``None`` for what is no list."""
    if key in SOURCES:
        return key
    own = next((source.key for source in SOURCES.values() if source.operation == key), None)
    if own is not None:
        return own
    return key if list_reading.list_operation(key) is not None else None


def source_of(key: str, starting: list[dict] = ()) -> Source:
    """The source ``key`` (a ``source_key``) names: one of Reports' own, or a list with the name and the days that the
    data a notebook was opened with (``Report.sources``) gave it, else its app's name and no days."""
    if key in SOURCES:
        return SOURCES[key]
    item = next((item for item in starting if item.get("key") == key), {})
    name = item.get("name") or installed.get_app_config(key.split(".", 1)[0]).verbose_name
    dates = item.get("dates")
    return Source(key, key, name, name, {}, tuple(dates) if dates else None)


def available(ctx: OperationContext) -> list[Source]:
    """Reports' own sources that ``ctx``'s person may use: their app on in the business and their list theirs to read."""
    on = active_apps(ctx.scope)
    return [source for source in SOURCES.values() if _readable(ctx, source, on)]


def offered(ctx: OperationContext, starting: list[dict]) -> list[Source]:
    """The sources ``ctx``'s person may use in a notebook opened with ``starting``, each once and only when they may read
    it: Reports' own, the other lists it was opened with and every other list of the apps (``listed``)."""
    on = active_apps(ctx.scope)
    opened = [source_of(item["key"], starting) for item in starting if item["key"] not in SOURCES]
    known = {source.operation for source in (*SOURCES.values(), *opened)}
    others = [source_of(name) for name in listed() if name not in known]
    return [source for source in (*SOURCES.values(), *opened, *others) if _readable(ctx, source, on)]


def listed() -> list[str]:
    """The name of every list of an app (not the platform's) that a model is offered and that is read a page at a
    time: its description tells what it holds."""
    modules = {config.label for config in module_configs()}
    return [
        name
        for name, op in sorted(registry.items())
        if op.app_label in modules and offered_to_a_model(op) and list_reading.list_operation(name) and list_reading.paged(op)
    ]


def _readable(ctx: OperationContext, source: Source, on) -> bool:
    return source.app in on and source.operation in registry and ctx.has(registry[source.operation].permission)


def row_schema(source: Source) -> type[BaseModel]:
    """The schema of one row of ``source``'s list."""
    return list_reading.row_schema(registry[source.operation])


def columns(ctx: OperationContext, source: Source) -> list[str]:
    """The columns of ``source`` that ``ctx``'s person sees, in the order of its list."""
    return list_reading.columns(ctx, registry[source.operation])


def namings(ctx: OperationContext, source: Source) -> list[record_names.Naming]:
    """The columns of ``source`` that ``ctx``'s person sees and that name a record, each with the column of its names."""
    return record_names.namings(row_schema(source), columns(ctx, source))


def codings(ctx: OperationContext, source: Source) -> list[code_names.Coding]:
    """The columns of ``source`` that ``ctx``'s person sees and whose codes its screens name, each with the column of
    their names."""
    return code_names.codings(registry[source.operation], row_schema(source), columns(ctx, source))


def money_columns(source: Source) -> frozenset[str]:
    """The columns of ``source`` that hold an amount, in minor units in its list."""
    return list_reading.money_columns(registry[source.operation])


def filters(source: Source, params: dict, period: tuple[dt.date | None, dt.date | None]) -> dict:
    """What ``source``'s list is asked with: the block's ``params``, with the report's ``period`` over its date filters,
    in Reports' own order."""
    asked = dict(params)
    start, end = period
    if source.date_filters and start is not None and end is not None:
        asked[source.date_filters[0]] = start.isoformat()
        asked[source.date_filters[1]] = end.isoformat()
    elif needs_days(source):
        for name in source.date_filters:
            asked.pop(name, None)
    return {**asked, **source.order}


def needs_days(source: Source) -> bool:
    """Whether the list of ``source`` cannot be asked without its days: it has no whole time to read."""
    fields = registry[source.operation].input.model_fields
    return source.date_filters is not None and any(fields[name].is_required() for name in source.date_filters)


def narrowed(asked, starting: list[dict]):
    """``asked`` (a ``SourceIn``) with the filters of the data its notebook was opened with (``Report.sources``) over
    its own wherever they find its rows: the notebook is about the rows its list showed."""
    renamed = {asked.key: {}, **source_of(asked.key).rows_of}
    params = dict(asked.params)
    for item in starting:
        if item["key"] in renamed:
            names = renamed[item["key"]]
            params.update({names.get(name, name): value for name, value in (item.get("params") or {}).items()})
    return asked.model_copy(update={"params": params})


def read(
    ctx: OperationContext, asked, period: tuple[dt.date | None, dt.date | None], starting: list[dict] = ()
) -> SourceData:
    """The whole of the source ``asked`` names (a ``SourceIn``) for ``ctx``'s person, filtered by its params and by
    ``period``, as a CSV; ``SourceRefused`` when it cannot be read or is too large. ``starting``: the data the
    notebook was opened with, which names a list that is not one of Reports' own sources and gives its days."""
    source = source_of(asked.key, starting)
    sheet = _Sheet(ctx, source)
    try:
        for rows in list_reading.pages(ctx, source.operation, filters(source, asked.params, period), most=MAX_ROWS):
            sheet.add(rows)
    except list_reading.TooManyRows:
        raise _too_large(source) from None
    except PermissionDenied:
        raise SourceRefused("source_forbidden", gettext(FORBIDDEN) % {"source": gettext(source.label)}) from None
    except (AppInactive, EntitlementBlocked, UnknownOperation):
        message = capfirst(gettext(UNAVAILABLE) % {"source": gettext(source.label)})
        raise SourceRefused("source_unavailable", message) from None
    except InvalidPayload:
        if not needs_days(source):
            raise
        message = capfirst(gettext(PERIOD_NOT_READ) % {"source": gettext(source.label)})
        raise SourceRefused("source_unavailable", message) from None
    return sheet.data()


def _too_large(source: Source) -> SourceRefused:
    return SourceRefused("source_too_large", gettext(TOO_LARGE) % {"source": gettext(source.label)})


class _Sheet:
    """The CSV of a source as its pages arrive, each row once, measured as it goes so as to stop at the limit; beside
    each column that names a record, its name (``record_names``), and beside each column of codes, their names
    (``code_names``)."""

    def __init__(self, ctx: OperationContext, source: Source) -> None:
        self.source = source
        self.columns = columns(ctx, source)
        self.namings = record_names.namings(row_schema(source), self.columns)
        self.names = record_names.Names(ctx, registry[source.operation])
        self.codings = code_names.codings(registry[source.operation], row_schema(source), self.columns)
        self.codes = code_names.Names(registry[source.operation], ctx.language)
        self.money = money_columns(source) & set(self.columns)
        self.zone = business_zone()
        self.decimals = currency_decimals(platform.business_currency(ctx.scope))
        self.parts: list[str] = []
        self.rows = 0
        self.size = 2  # the quotes around the content
        self._write([record_names.header(self.columns, [*self.namings, *self.codings])])

    def add(self, rows: list) -> None:
        self._write([self._cells(row) for row in rows])
        self.rows += len(rows)

    def data(self) -> SourceData:
        return SourceData(key=self.source.key, rows=self.rows, content="".join(self.parts), size=self.size)

    def _write(self, lines: list[list[str]]) -> None:
        buffer = io.StringIO()
        csv.writer(buffer, lineterminator="\n").writerows(lines)
        text = buffer.getvalue()
        # As JSON carries it to the function: without its quotes, which the content's own were counted for.
        self.size += len(json.dumps(text, ensure_ascii=False).encode()) - 2
        if self.size > MAX_SOURCE_BYTES:
            raise _too_large(self.source)
        self.parts.append(text)

    def _cells(self, row) -> list[str]:
        values = row.model_dump()
        decimals = values.get("currency_decimals", self.decimals)
        cells = {name: self._cell(values.get(name), decimals if name in self.money else None) for name in self.columns}
        named = {naming.of: self._cell(self.names.of(naming, values.get(naming.of)), None) for naming in self.namings}
        named |= {coding.of: self._cell(self.codes.of(coding, values.get(coding.of)), None) for coding in self.codings}
        return [cell for name in self.columns for cell in (cells[name], named.get(name)) if cell is not None]

    def _cell(self, value, decimals: int | None) -> str:
        if value is None:
            return ""
        if decimals is not None and isinstance(value, int):
            return f"{Decimal(value).scaleb(-decimals):.{decimals}f}"
        return self._text(value)

    def _text(self, value) -> str:
        if isinstance(value, bool):
            return "true" if value else "false"
        if isinstance(value, dt.datetime) and timezone.is_aware(value):
            return timezone.localtime(value, self.zone).replace(tzinfo=None).isoformat()
        if isinstance(value, dt.date | dt.time):
            return value.isoformat()
        if isinstance(value, list | dict):
            return json.dumps(value, ensure_ascii=False, default=str)
        return str(value)
