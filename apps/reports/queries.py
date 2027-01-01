"""Reads of Reports (``READ ONLY``): the saved reports, a report with its blocks, the blocks put on the Home, the sources
a person may use, the notebook's tools and the files a report and a block are exported to; and the finders of a report
and a block that ``services`` reuses.

A saved report is the business's; an unsaved notebook, only its opener's. A block's last result is shown only to
whoever calculated it: another person may see columns this one does not, so this one recalculates with their own."""

import base64
from typing import Any
from uuid import UUID

from django.db.models import Count, Max, Q, QuerySet
from django.db.models.functions import Lower
from django.utils import translation
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live import list_files
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.reports import assistant, csv_file, excel, exporting, pdf, sources
from apps.reports.models import Block, Report
from apps.reports.schemas import (
    BlockCsvOut,
    BlockFoundOut,
    BlockRefIn,
    ExportFileOut,
    PinnedBlocksIn,
    PinnedBlocksOut,
    ReportDetailIn,
    ReportFoundOut,
    ReportListIn,
    ReportOut,
    ReportPageOut,
    ReportRefIn,
    SourceListIn,
    SourceListOut,
    ToolListIn,
    ToolListOut,
)
from base import operations as platform
from base.models import HubUser
from base.ordering import list_order_for
from base.queries.people import hub_user_of, team_name, team_name_at, with_shown_names
from base.text_search import contains_text

REPORT_NOT_FOUND = _("This report no longer exists.")
BLOCK_NOT_FOUND = _("This block no longer exists.")
NO_TABLE = _("This block has no table to download.")


#: The model columns behind each sort of the list.
REPORT_ORDER = {"title": (Lower("title"),), "updated_at": ("updated_at",)}


@operation(
    "reports.report.list",
    kind="query",
    permission="reports.view",
    input=ReportListIn,
    output=ReportPageOut,
    ai={
        "description": "Lists the saved reports of the business, most recently changed first, with how many blocks "
        "each has; searches by a piece of the title, a page at a time.",
        "asks": {
            "en": ("which reports have I saved?", "find my report about the sales of November"),
            "es": ("¿qué informes tengo guardados?", "busca mi informe de las ventas de noviembre"),
        },
    },
)
def report_list(ctx: OperationContext, params: ReportListIn) -> dict:
    """Lists the saved reports of the business, most recently changed first, with how many blocks each has; searches by a
    piece of the name, a page at a time.

    Unsaved notebooks are not listed. ``reports.report.detail`` opens one report with its blocks."""
    me = hub_user_of(ctx)
    reports = Report.objects.filter(saved_at__isnull=False)
    if params.search:
        reports = reports.filter(contains_text(params.search, "title"))
    rows = reports.annotate(
        blocks_count=Count("blocks"),
        mine_at=Max("blocks__calculated_at", filter=Q(blocks__calculated_by=me) if me else Q(blocks__calculated_by=None)),
    ).select_related("saved_by").order_by(*list_order_for(params.sort, columns=REPORT_ORDER))
    rows = with_shown_names(rows, "saved_by")
    return {
        "rows": [_row(report) for report in rows[params.offset : params.offset + params.limit]],
        "total": reports.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "reports.report.detail",
    kind="query",
    permission="reports.view",
    input=ReportDetailIn,
    output=ReportOut,
)
def report_detail(ctx: OperationContext, data: ReportDetailIn) -> dict:
    """Opens one report with its blocks in their order and the last result of each for the person who asks.

    Each block says what it asked, its chart and whether it is on the Home; its result, the sentence, the figures and
    the table as they came out for that person. A block with no result was never calculated by them. A result is as
    old as its `calculated_at`: opening the report on its page of Reports calculates every block with the data of now.
    ``reports.report.list`` finds the saved reports."""
    me = hub_user_of(ctx)
    report = report_out(find_report(me, data.id), me)
    return {**report, "blocks": report["blocks"][data.offset :]}


@operation(
    "reports.report.find",
    kind="query",
    permission="reports.view",
    input=ReportRefIn,
    output=ReportFoundOut,
    ai=INTERNAL,
)
def report_found(ctx: OperationContext, data: ReportRefIn) -> dict:
    """The report a write acts on, as the assistant's card names it."""
    report = find_report(hub_user_of(ctx), data.id)
    return {"id": report.pk, "name": _shown_name(ctx, report)}


@operation(
    "reports.block.find",
    kind="query",
    permission="reports.view",
    input=BlockRefIn,
    output=BlockFoundOut,
    ai=INTERNAL,
)
def block_found(ctx: OperationContext, data: BlockRefIn) -> dict:
    """The block a write acts on, as the assistant's card names it: by what it asked, with its report."""
    block = find_block(hub_user_of(ctx), data.id)
    return {"id": block.pk, "name": block.request, "report": _shown_name(ctx, block.report)}


@operation(
    "reports.source.list",
    kind="query",
    permission="reports.view",
    input=SourceListIn,
    output=SourceListOut,
    ai={
        "description": "Not an assistant tool: the data the person can see, which a notebook opened without any takes "
        "its suggested questions from.",
        "risk": "high",
    },
)
def source_list(ctx: OperationContext, data: SourceListIn) -> dict:
    """Lists Reports' own sources of data the person may read, with their columns and whether the report's period
    filters them.

    They are the sales, their lines, the products, the customers, the invoices and the cash register sessions, each
    while its app is on. A notebook opened without a list takes its suggested questions from them."""
    return {
        "sources": [
            {
                "key": source.key,
                "label": gettext(source.name),
                "operation": source.operation,
                "dated": source.date_filters is not None,
                "columns": sources.columns(ctx, source),
            }
            for source in sources.available(ctx)
        ]
    }


@operation(
    "reports.tool.list",
    kind="query",
    permission="reports.manage",
    input=ToolListIn,
    output=ToolListOut,
    ai={
        "description": "Not an assistant tool: the tools the notebook's page offers the assistant in its turn "
        "(``page_tools``).",
        "risk": "high",
    },
)
def tool_list(ctx: OperationContext, data: ToolListIn) -> dict:
    """Lists the tools the notebook's page of a report offers the assistant: ``run_block`` and ``cannot_answer``.

    ``run_block`` comes with the sources the person may read, only when there is one. Without ``report_id``, those of a
    notebook opened with no list."""
    report = find_report(hub_user_of(ctx), data.report_id) if data.report_id else None
    return {"tools": assistant.tools(ctx, report)}


@operation(
    "reports.report.pdf",
    kind="query",
    permission="reports.view",
    input=ReportRefIn,
    output=ExportFileOut,
)
def report_pdf(ctx: OperationContext, data: ReportRefIn) -> dict:
    """Exports a report to PDF, to download: each block with the last result the person who asks calculated.

    Nothing is calculated for it. ``reports.report.excel`` gives the same as a spreadsheet."""
    seen = _seen(ctx, data.id)
    return _file(seen, "pdf", pdf.CONTENT_TYPE, pdf.report_pdf(seen))


@operation(
    "reports.report.excel",
    kind="query",
    permission="reports.view",
    input=ReportRefIn,
    output=ExportFileOut,
)
def report_excel(ctx: OperationContext, data: ReportRefIn) -> dict:
    """Exports a report to an Excel spreadsheet, to download: a sheet with the figures and one per table, with the last
    results the person who asks calculated.

    Nothing is calculated for it. ``reports.report.pdf`` gives the same as a PDF."""
    seen = _seen(ctx, data.id)
    return _file(seen, "xlsx", excel.CONTENT_TYPE, excel.report_excel(seen))


@operation(
    "reports.block.csv",
    kind="query",
    permission="reports.view",
    input=BlockRefIn,
    output=BlockCsvOut,
)
def block_csv(ctx: OperationContext, data: BlockRefIn) -> dict:
    """Downloads one block of a report as a CSV: its table or, without one, the values of its chart, as the person who
    asks last calculated them.

    A block with neither is not found. ``reports.report.excel`` exports every table of the report."""
    me = hub_user_of(ctx)
    block = block_out(find_block(me, data.id), me)
    content = csv_file.block_csv(block, ctx.language)
    if content is None:
        raise NotFound(NO_TABLE)
    filename = list_files.file_name(block["request"], "csv")
    return {"filename": filename, "content_type": csv_file.CONTENT_TYPE, "csv": content}


@operation(
    "reports.block.pinned",
    kind="query",
    permission="reports.view",
    input=PinnedBlocksIn,
    output=PinnedBlocksOut,
)
def pinned_blocks(ctx: OperationContext, data: PinnedBlocksIn) -> dict:
    """Lists the blocks of the saved reports that are on the Home as panels, by report and in their order: what each
    asked and the name of its report."""
    found = Block.objects.filter(pinned=True, report__saved_at__isnull=False).select_related("report")
    return {
        "rows": [
            {"id": block.pk, "title": block.report.title, "request": block.request}
            for block in found.order_by("report__title", "report_id", "position", "id")
        ]
    }


def visible(me: HubUser | None) -> QuerySet[Report]:
    """The reports ``me`` may open: the saved ones and the notebooks they opened and left unsaved."""
    mine = Q(created_by=me) if me else Q(created_by__isnull=True)
    return Report.objects.filter(Q(saved_at__isnull=False) | mine)


def find_report(me: HubUser | None, report_id: UUID, *, lock: bool = False) -> Report:
    """The report ``report_id`` among those ``me`` may open; ``NotFound`` when there is none. ``lock`` holds its row
    until the command's COMMIT."""
    found = visible(me).filter(pk=report_id)
    report = (found.select_for_update() if lock else found).first()
    if report is None:
        raise NotFound(REPORT_NOT_FOUND)
    return report


def find_block(me: HubUser | None, block_id: UUID, *, lock: bool = False) -> Block:
    """The block ``block_id`` of a report ``me`` may open; ``lock`` holds its report's row (every write on a report's
    blocks takes it, so two never shuffle its order at once)."""
    block = Block.objects.filter(pk=block_id, report__in=visible(me)).first()
    if block is None:
        raise NotFound(BLOCK_NOT_FOUND)
    if lock:
        Report.objects.select_for_update().filter(pk=block.report_id).first()
        block.refresh_from_db()
    return block


def report_out(report: Report, me: HubUser | None) -> dict[str, Any]:
    """``report`` with its blocks in their order, as ``ReportOut`` answers it to ``me``."""
    return {
        "id": report.pk,
        "title": report.title,
        "saved": report.saved_at is not None,
        "sources": sources_out(report.sources),
        "period": report.period,
        "period_from": report.period_from,
        "period_to": report.period_to,
        "updated_at": report.updated_at,
        "blocks": [block_out(block, me) for block in report.blocks.order_by("position", "id")],
    }


def block_out(block: Block, me: HubUser | None) -> dict[str, Any]:
    """``block`` as ``BlockOut`` answers it to ``me``: its last result only if ``me`` calculated it."""
    return {
        "id": block.pk,
        "report_id": block.report_id,
        "position": block.position,
        "request": block.request,
        "sources": sources_out(block.sources, block.report.sources),
        "chart": block.chart,
        "pinned": block.pinned,
        "result": _result(block) if block.calculated_at and block.calculated_by_id == (me.pk if me else None) else None,
    }


def sources_out(items: list[dict], starting: list[dict] | None = None) -> list[dict[str, Any]]:
    """Each source kept as ``{key, params}`` (and ``shown`` and ``dates``, the data a notebook was opened with), with its name in the
    reader's language: a list that is not one of Reports' own by the name ``starting`` (the data its notebook was
    opened with) gave it."""
    named = items if starting is None else starting
    return [
        {
            "key": item["key"],
            "label": _name(item["key"], named),
            "params": item.get("params") or {},
            "shown": item.get("shown") or [],
            "dates": item.get("dates") or [],
        }
        for item in items
    ]


def _name(key: str, starting: list[dict]) -> str:
    try:
        return gettext(sources.source_of(key, starting).name)
    except LookupError:
        return key


def _result(block: Block) -> dict[str, Any]:
    error = {"reason": block.error_code, "message": block.error_message} if block.error_code else None
    return {
        "status": block.status,
        "outputs": block.outputs,
        "error": error,
        "duration_ms": block.duration_ms,
        "corrected": block.corrected,
        "calculated_at": block.calculated_at,
    }


def _row(report: Report) -> dict[str, Any]:
    return {
        "id": report.pk,
        "title": report.title,
        "blocks": report.blocks_count,
        "period": report.period,
        "saved_at": report.saved_at,
        "saved_by": team_name_at(report, "saved_by"),
        "updated_at": report.updated_at,
        "calculated_at": report.mine_at,
    }


def _seen(ctx: OperationContext, report_id: UUID) -> exporting.Seen:
    """The report ``report_id`` as its notebook shows it to ``ctx``'s person: what every export of it writes."""
    me = hub_user_of(ctx)
    return exporting.Seen(
        report_out(find_report(me, report_id), me),
        by=team_name(me),
        language=ctx.language,
        currency=platform.business_currency(ctx.scope),
    )


def _file(seen: exporting.Seen, extension: str, content_type: str, content: bytes) -> dict[str, str]:
    """A report's file, named by the report in the language of whoever exports it."""
    with translation.override(seen.language):
        name = list_files.file_name(exporting.name(seen.report), extension)
    return {"filename": name, "content_type": content_type, "content_base64": base64.b64encode(content).decode()}


def _shown_name(ctx: OperationContext, report: Report) -> str:
    with translation.override(ctx.language):
        return report.title or gettext(exporting.UNTITLED)
