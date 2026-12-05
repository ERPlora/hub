"""Calculating a block. Asking (``reports.block.run``) runs the code the assistant wrote; recalculating
(``reports.block.recalculate``) runs the code kept, with the data of the moment and without the assistant.

Both wait on the isolated function with no database of their own (``database=False``): the data is read apart, in a
thread with its own short transactions (``base.outbound.apart``), before the wait; the outcome is kept apart after it
(``reports.block.record``). Nothing of the business's database is held while the function works."""

import datetime as dt
import json
from dataclasses import dataclass

import pydantic
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import get, operation

from apps.reports import assistant, periods, runner, sources
from apps.reports.models import Report
from apps.reports.queries import BLOCK_NOT_FOUND, find_block, find_report
from apps.reports.schemas import BlockOut, BlockRefIn, BlockRunIn, BlockRunOut, SourceIn
from base import operations as platform
from base import outbound
from base.business import business_zone
from base.queries.catalog_images import business_language
from base.queries.people import hub_user_of

#: Bytes a call to the function takes at most: Lambda's 6 MB for a synchronous invocation, with room to spare.
MAX_PAYLOAD_BYTES = 6_000_000
UNAVAILABLE = _("The calculation could not be done right now: try again in a moment.")
TOO_LARGE = _("There is too much data in this block to calculate at once: shorten the period or filter more.")
CHANGED = _("This block asks for data its list no longer takes: ask for it again.")


@dataclass(frozen=True)
class _Ready:
    """What a calculation needs, read before waiting on the function: the data, or why it cannot be read."""

    tenant: str
    params: dict
    data: list[sources.SourceData]
    refused: sources.SourceRefused | None = None


@operation(
    "reports.block.run",
    kind="command",
    permission="reports.manage",
    input=BlockRunIn,
    output=BlockRunOut,
    ai={
        "description": "Not an assistant tool of the chat: the notebook's page answers its own tool, run_block, with "
        "it.",
        "risk": "high",
    },
    database=False,
)
def run_block(ctx: OperationContext, data: BlockRunIn) -> dict:
    """A block asked for (new, or changed when ``block_id`` comes) calculated and kept, with what the assistant hears
    of it (``told``): its outputs, or its error to correct."""
    ready = outbound.apart(_ready_to_ask, ctx, data)
    outcome = _calculate(ready, data.code)
    asked = data.model_dump(include={"block_id", "request", "sources", "code"})
    block = outbound.apart(_keep, ctx, {"report_id": data.report_id, "block_id": data.block_id, "asked": asked, "outcome": outcome})
    return {**block, "told": assistant.told(block)}


@operation(
    "reports.block.recalculate",
    kind="command",
    permission="reports.view",
    input=BlockRefIn,
    output=BlockOut,
    ai={
        "description": "Not an assistant tool: «Repeat the calculation», «Retry», opening a report and changing its "
        "period.",
        "risk": "high",
    },
    database=False,
)
def recalculate_block(ctx: OperationContext, data: BlockRefIn) -> dict:
    code, report_id, ready = outbound.apart(_ready_again, ctx, data.id)
    outcome = _calculate(ready, code)
    return outbound.apart(_keep, ctx, {"report_id": report_id, "block_id": data.id, "outcome": outcome})


def _ready_to_ask(ctx: OperationContext, data: BlockRunIn) -> _Ready:
    report = find_report(hub_user_of(ctx), data.report_id)
    if data.block_id is not None and not report.blocks.filter(pk=data.block_id).exists():
        raise NotFound(BLOCK_NOT_FOUND)
    return _read(ctx, report, data.sources)


def _ready_again(ctx: OperationContext, block_id) -> tuple[str, object, _Ready]:
    block = find_block(hub_user_of(ctx), block_id)
    try:
        asked = [SourceIn.model_validate(item) for item in block.sources]
    except pydantic.ValidationError:
        refused = sources.SourceRefused("source_unavailable", gettext(CHANGED))
        return block.code, block.report_id, _Ready(_tenant(ctx), {}, [], refused)
    return block.code, block.report_id, _read(ctx, block.report, asked)


def _read(ctx: OperationContext, report: Report, asked: list[SourceIn]) -> _Ready:
    """The data of ``asked`` for ``ctx``'s person, narrowed by the data ``report`` was opened with and in its period
    on the business's clock; and the code's ``params``: that period, and the business's language and currency for its
    texts and amounts."""
    today = periods.today(business_zone())
    start, end = periods.resolve(report.period, report.period_from, report.period_to, today=today)
    params = {
        "period": report.period or None,
        "date_from": _iso(start),
        "date_to": _iso(end),
        "today": today.isoformat(),
        "language": business_language(ctx),
        "currency": platform.business_currency(ctx.scope),
    }
    try:
        data = [sources.read(ctx, sources.narrowed(item, report.sources), (start, end)) for item in asked]
    except sources.SourceRefused as refused:
        return _Ready(_tenant(ctx), params, [], refused)
    return _Ready(_tenant(ctx), params, data)


def _calculate(ready: _Ready, code: str) -> dict:
    """The outcome of running ``code`` on ``ready``'s data, as ``reports.block.record`` keeps it. No data at all
    calculates nothing; too much, neither."""
    if ready.refused is not None:
        return _failed(ready.refused.code, ready.refused.message)
    if all(item.rows == 0 for item in ready.data):
        return {"status": "empty"}
    event = {
        "code": code,
        "sources": {item.key: {"format": "csv", "content": item.content} for item in ready.data},
        "params": ready.params,
        "timeout_seconds": runner.CODE_SECONDS,
    }
    if len(json.dumps(event, ensure_ascii=False).encode()) > MAX_PAYLOAD_BYTES:
        return _failed("source_too_large", gettext(TOO_LARGE))
    try:
        answer = runner.invoke(event, tenant=ready.tenant)
    except runner.RunnerUnavailable:
        return _failed("runner_unavailable", gettext(UNAVAILABLE))
    if answer.ok:
        outputs = [output.model_dump() for output in answer.outputs]
        return {"status": "done", "outputs": outputs, "stdout": answer.stdout, "duration_ms": answer.duration_ms}
    error = answer.error
    return {
        **_failed(error.kind, error.message),
        "traceback": error.traceback,
        "stdout": answer.stdout,
        "duration_ms": answer.duration_ms,
    }


def _failed(code: str, message: str) -> dict:
    return {"status": "failed", "error_code": code, "error_message": message}


def _keep(ctx: OperationContext, record: dict) -> dict:
    """The outcome kept with its block by ``reports.block.record``, in a transaction of its own."""
    op = get("reports.block.record")
    return op(ctx, op.input.model_validate(record)).model_dump()


def _tenant(ctx: OperationContext) -> str:
    return str(platform.hub_id(ctx.scope))


def _iso(day: dt.date | None) -> str | None:
    return day.isoformat() if day else None
