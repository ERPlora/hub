"""Reads of Reports (``READ ONLY``): the saved reports, a report with its blocks, the sources a person may use and the
notebook's tools; and the finders of a report and a block that ``services`` reuses.

A saved report is the business's; an unsaved notebook, only its opener's. A block's last result is shown only to
whoever calculated it: another person may see columns this one does not, so this one recalculates with their own."""

from typing import Any
from uuid import UUID

from django.db.models import Count, Max, Q, QuerySet
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import INTERNAL, operation

from apps.reports import assistant, sources
from apps.reports.models import Block, Report
from apps.reports.schemas import (
    ReportListIn,
    ReportOut,
    ReportPageOut,
    ReportRefIn,
    SourceListIn,
    SourceListOut,
    ToolListIn,
    ToolListOut,
)
from base.models import HubUser
from base.queries.people import hub_user_of
from base.text_search import contains_text

REPORT_NOT_FOUND = _("This report no longer exists.")
BLOCK_NOT_FOUND = _("This block no longer exists.")
NO_REPORT_CALLED = _("No report is called “%(said)s”.")
SEVERAL_REPORTS = _("There are several reports called “%(said)s”: %(names)s. Say which one.")
#: How many reports a name that fits several lists.
MAX_CANDIDATES = 5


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
    me = hub_user_of(ctx)
    reports = Report.objects.filter(saved_at__isnull=False)
    if params.search:
        reports = reports.filter(contains_text(params.search, "title"))
    rows = reports.annotate(
        blocks_count=Count("blocks"),
        mine_at=Max("blocks__calculated_at", filter=Q(blocks__calculated_by=me) if me else Q(blocks__calculated_by=None)),
    ).order_by("-updated_at", "id")
    return {
        "rows": [_row(report) for report in rows[params.offset : params.offset + params.limit]],
        "total": reports.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


# Not an assistant tool: the notebook opens a report with it, and the cards of the writes on a report read its title.
@operation(
    "reports.report.detail", kind="query", permission="reports.view", input=ReportRefIn, output=ReportOut, ai=INTERNAL
)
def report_detail(ctx: OperationContext, data: ReportRefIn) -> dict:
    me = hub_user_of(ctx)
    return report_out(find_report(me, data), me)


# Not an assistant tool: what the notebook offers as data («With what data?») and the chips of its header.
@operation(
    "reports.source.list", kind="query", permission="reports.view", input=SourceListIn, output=SourceListOut, ai=INTERNAL
)
def source_list(ctx: OperationContext, data: SourceListIn) -> dict:
    return {
        "sources": [
            {
                "key": source.key,
                "label": gettext(source.label),
                "operation": source.operation,
                "dated": source.date_filters is not None,
                "columns": sources.columns(ctx, source),
            }
            for source in sources.available(ctx)
        ]
    }


# Not an assistant tool: the tools the notebook's page offers the assistant in its turn (``page_tools``).
@operation(
    "reports.tool.list", kind="query", permission="reports.manage", input=ToolListIn, output=ToolListOut, ai=INTERNAL
)
def tool_list(ctx: OperationContext, data: ToolListIn) -> dict:
    report = find_report(hub_user_of(ctx), data.report_id) if data.report_id else None
    return {"tools": assistant.tools(ctx, report)}


def visible(me: HubUser | None) -> QuerySet[Report]:
    """The reports ``me`` may open: the saved ones and the notebooks they opened and left unsaved."""
    mine = Q(created_by=me) if me else Q(created_by__isnull=True)
    return Report.objects.filter(Q(saved_at__isnull=False) | mine)


def find_report(me: HubUser | None, ref: ReportRefIn | UUID, *, lock: bool = False) -> Report:
    """The report ``ref`` names (its id, or a ``ReportRefIn`` by its id or its name), among those ``me`` may open;
    ``NotFound`` when there is none, ``Conflict`` (``reports.report_ambiguous``) when the name fits several. ``lock``
    holds its row until the command's COMMIT."""
    report_id = ref if isinstance(ref, UUID) else ref.id or _named(ref.called)
    found = visible(me).filter(pk=report_id)
    report = (found.select_for_update() if lock else found).first()
    if report is None:
        raise NotFound(REPORT_NOT_FOUND)
    return report


def _named(said: str) -> UUID:
    named = Report.objects.filter(saved_at__isnull=False).order_by("-updated_at", "id")
    for fitting in (named.filter(title__iexact=said), named.filter(contains_text(said, "title"))):
        candidates = list(fitting[:MAX_CANDIDATES])
        if len(candidates) > 1:
            titles = ", ".join(candidate.title for candidate in candidates)
            raise Conflict(gettext(SEVERAL_REPORTS) % {"said": said, "names": titles}, code="reports.report_ambiguous")
        if candidates:
            return candidates[0].pk
    raise NotFound(gettext(NO_REPORT_CALLED) % {"said": said})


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
        "code": block.code,
        "sources": sources_out(block.sources),
        "chart": block.chart,
        "result": _result(block) if block.calculated_at and block.calculated_by_id == (me.pk if me else None) else None,
    }


def sources_out(items: list[dict]) -> list[dict[str, Any]]:
    """Each source kept as ``{key, params}``, with its label in the reader's language."""
    return [
        {"key": item["key"], "label": _label(item["key"]), "params": item.get("params") or {}} for item in items
    ]


def _label(key: str) -> str:
    source = sources.SOURCES.get(key)
    return gettext(source.label) if source else key


def _result(block: Block) -> dict[str, Any]:
    error = None
    if block.error_code:
        error = {"code": block.error_code, "message": block.error_message, "traceback": block.traceback}
    return {
        "status": block.status,
        "outputs": block.outputs,
        "stdout": block.stdout,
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
        "updated_at": report.updated_at,
        "calculated_at": report.mine_at,
    }
