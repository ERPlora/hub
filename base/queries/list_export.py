"""The download of a list (``base.list.export``, BASE-F138): any list of an app, asked with the filters, the search and
the order its table has set, read whole as the person downloading it may read it (``base.list_reading``) and written
to an Excel, a PDF or a CSV with the table's columns and headers (``live.list_files``, in the Hub's words:
``base.list_writing``). Its pages are read in the one
transaction of this read, in the list's own order, each row once.

The rows are the list's own, or the ones its app declares for its files (``base.list_downloads``).

A format an app writes itself (``LiveAppConfig.list_exports``: the Excel of Invoices for the accountant, a CSV its own
import reads back) comes from that export, for whoever may run it."""

import base64
import datetime as dt
import json
import uuid
from typing import Any

from babel.numbers import format_decimal
from django.utils import timezone
from django.utils.translation import gettext, ngettext
from django.utils.translation import gettext_lazy as _
from live import list_files
from live.context import OperationContext
from live.errors import InvalidPayload, PermissionDenied
from live.list_files import BOM, Money, Table
from live.meta import all_live_app_configs
from live.operations import INTERNAL, Operation, operation, registry

from base import list_downloads, list_reading
from base import operations as platform
from base.assistant.cards import moment
from base.business import babel_locale, business_zone
from base.list_writing import BusinessWriting
from base.schemas.list_export import ListColumnIn, ListExportIn, ListExportOut
from base.who_acted import name_on_paper, platform_fields

#: The attribute of a module's ``LiveAppConfig`` naming the formats of its lists it writes itself: list → format →
#: its own export, a read that takes the list's filters.
LIST_EXPORTS_ATTRIBUTE = "list_exports"
#: The most rows each format takes: a PDF of more is no longer a document anyone reads.
MOST = {"xlsx": 50_000, "csv": 50_000, "pdf": 2_000}
WRITERS = {"xlsx": list_files.excel_file, "pdf": list_files.pdf_file, "csv": list_files.csv_file}
CONTENT_TYPES = {
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "pdf": "application/pdf",
    "csv": "text/csv",
}

NOT_A_LIST = _("This is not a list that can be downloaded.")
UNTITLED = _("List")
NO_COLUMNS = _("None of the table's columns is in this list.")
DOWNLOADED = _("Downloaded on %(moment)s")
SEARCHED = _("Search: “%(text)s”")


@operation(
    "base.list.export",
    kind="query",
    permission=None,  # The list's own read asks for its permission.
    input=ListExportIn,
    output=ListExportOut,
    ai=INTERNAL,
)
def list_export(ctx: OperationContext, data: ListExportIn) -> dict:
    """Downloads any list of an app as an Excel, a PDF or a CSV, with the filters, search, order and columns its table
    has set, read whole as the person may read it.

    An app may write a format of its own (the Excel of invoices for the accountant, say), which then comes from that
    export. A read that is not a list is refused as one the person may not download."""
    op = list_reading.list_operation(data.operation)
    if op is None:
        # Never which reads exist: what is no list is refused as one the person may not download.
        raise PermissionDenied(gettext(NOT_A_LIST), code="base.list_unknown")
    columns = _visible(ctx, op, data.asked_columns)
    own = _own_file(ctx, data)
    if own is not None:
        return own
    read, added = _written_from(op)
    cells = _Cells(ctx, read, [*columns, *added])
    try:
        pages = list_reading.pages(ctx, read.name, data.asked_params, most=MOST[data.format])
        rows = [cells.of(row) for page in pages for row in page]
    except list_reading.TooManyRows:
        raise InvalidPayload(_too_long(data.format, ctx.language), code="base.list_too_long") from None
    now = timezone.localtime(timezone.now(), business_zone())
    title = data.title.strip() or gettext(UNTITLED)
    kept = _filled(rows, table=len(columns), added=len(added))
    labels = [cells.columns[at].label for at in kept]
    rows = [[row[at] for at in kept] for row in rows]
    table = Table(title, _heading(data, now, ctx.language), labels, rows, BusinessWriting(ctx.language))
    return {
        "filename": list_files.file_name(f"{title}-{now.date().isoformat()}", data.format),
        "content_type": CONTENT_TYPES[data.format],
        "rows": len(rows),
        "content_base64": base64.b64encode(WRITERS[data.format](table)).decode(),
    }


def _written_from(op: Operation) -> tuple[Operation, list[ListColumnIn]]:
    """The read the files of the list ``op`` are written from, with the columns they add: its own rows, or what its app
    declares for them."""
    declared = list_downloads.declared().get(op.name)
    if declared is None:
        return op, []
    return registry[declared.read], [ListColumnIn(key=key, label=str(label)) for key, label in declared.columns]


def _filled(rows: list[list[list_files.Cell]], *, table: int, added: int) -> list[int]:
    """The columns the file keeps: the ``table``'s, and of the ``added`` ones after them those that some row fills."""
    return [*range(table), *(at for at in range(table, table + added) if any(row[at] not in (None, "") for row in rows))]


def own_exports() -> dict[tuple[str, str], str]:
    """Each format of a list its app writes itself, ``(list, format)``, with that app's export."""
    return {
        (listed, file_format): own
        for config in all_live_app_configs()
        for listed, formats in getattr(config, LIST_EXPORTS_ATTRIBUTE, {}).items()
        for file_format, own in formats.items()
    }


def _own_file(ctx: OperationContext, data: ListExportIn) -> dict | None:
    """The file of the list's own export of its format, with the filters it takes; ``None`` without one, or when
    ``ctx``'s person may read the list but not run its export."""
    own = registry.get(own_exports().get((data.operation, data.format), ""))
    if own is None or not ctx.has(own.permission):
        return None
    taken = {key: value for key, value in data.asked_params.items() if key in own.input.model_fields}
    answer = platform.call(ctx, own.name, {key: value for key, value in taken.items() if key not in list_reading.PAGING})
    counted = next((getattr(answer, name) for name in ("rows", "invoices") if hasattr(answer, name)), None)
    return {
        "filename": answer.filename,
        "content_type": answer.content_type,
        "rows": counted,
        "content_base64": _base64_of(answer),
    }


def _base64_of(answer) -> str:
    """An export's file in base64: as it comes, or its CSV's text with the mark Excel needs."""
    if hasattr(answer, "content_base64"):
        return answer.content_base64
    text = getattr(answer, "csv", None) or getattr(answer, "content", "")
    return base64.b64encode((text if text.startswith(BOM) else BOM + text).encode()).decode()


def _visible(ctx: OperationContext, op: Operation, asked: list[ListColumnIn]) -> list[ListColumnIn]:
    """The table's columns that are fields of the list's rows ``ctx``'s person sees: a file never carries what its
    screen would give empty."""
    seen = set(list_reading.columns(ctx, op))
    columns = [column for column in asked if column.key.split(".", 1)[0] in seen]
    if not columns:
        raise InvalidPayload(gettext(NO_COLUMNS), code="base.list_no_columns", fields={"columns": gettext(NO_COLUMNS)})
    return columns


def _too_long(file_format: str, language: str) -> str:
    """Why a list too long for ``file_format`` is not downloaded, with the most it takes written as ``language`` does."""
    most = MOST[file_format]
    said = {"most": format_decimal(most, locale=babel_locale(language))}
    if file_format == "pdf":
        return ngettext(
            "This list has more than %(most)s row, the most a PDF takes: filter it more or download it in Excel.",
            "This list has more than %(most)s rows, the most a PDF takes: filter it more or download it in Excel.",
            most,
        ) % said
    return ngettext(
        "This list has more than %(most)s row, the most a download takes: filter it more.",
        "This list has more than %(most)s rows, the most a download takes: filter it more.",
        most,
    ) % said


def _heading(data: ListExportIn, now: dt.datetime, language: str) -> list[str]:
    """What a PDF says under its title: when it was downloaded, each filter as the list shows it, and its search."""
    lines = [gettext(DOWNLOADED) % {"moment": moment(now.replace(tzinfo=None).isoformat(), "date-time", language)}]
    lines += data.shown
    search = data.asked_params.get("search")
    if isinstance(search, str) and search.strip():
        lines.append(gettext(SEARCHED) % {"text": search.strip()})
    return lines


class _Cells:
    """A row of the list as the cells of the table's columns: an amount in its currency, a moment on the business's
    clock, a value of a closed list in the table's words, an empty one too when the table has words for it, and what the
    platform did said as the screens say it, never by the mark it signs with."""

    def __init__(self, ctx: OperationContext, op: Operation, columns: list[ListColumnIn]) -> None:
        self.columns = columns
        self.money = list_reading.money_columns(op)
        self.currency = platform.business_currency(ctx.scope)
        self.zone = business_zone()
        self.by_platform = platform_fields(list_reading.row_schema(op))

    def of(self, row) -> list[list_files.Cell]:
        values = row.model_dump()
        currency = values.get("currency") or self.currency
        return [self._cell(values, column, currency) for column in self.columns]

    def _cell(self, values: dict, column: ListColumnIn, currency: str) -> list_files.Cell:
        value = _reached(values, column.key)
        said = column.options.get(_option_key(value))
        if value is None or said is not None:
            return said
        if values.get(self.by_platform.get(column.key, "")):
            return name_on_paper(value)
        if column.key in self.money and isinstance(value, int) and not isinstance(value, bool):
            return Money(value, currency)
        return self._plain(value)

    def _plain(self, value: Any) -> list_files.Cell:
        if isinstance(value, dt.datetime) and timezone.is_aware(value):
            return timezone.localtime(value, self.zone).replace(tzinfo=None)
        if isinstance(value, uuid.UUID):
            return str(value)
        if isinstance(value, list) and all(isinstance(item, str | int | float) for item in value):
            return ", ".join(str(item) for item in value)
        if isinstance(value, list | dict):
            return json.dumps(value, ensure_ascii=False, default=str)
        return value


def _reached(values: dict, key: str) -> Any:
    """The value at ``key`` of a row, through the fields inside it for a dotted path; ``None`` where there is none."""
    value: Any = values
    for part in key.split("."):
        if not isinstance(value, dict):
            return None
        value = value.get(part)
    return value


def _option_key(value: Any) -> str:
    """A value as the table names its options: ``true``/``false`` for a yes or no, nothing for none, else its text."""
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    return str(value)
