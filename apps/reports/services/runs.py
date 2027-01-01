"""Calculating a block. Asking (``reports.block.run``) has the code written on the Hub's side (``writer``) for what the
chat asked in words, and runs it; recalculating (``reports.block.recalculate``) runs the code kept, with the data of
the moment and without the assistant. The code never leaves the Hub.

Both wait on the model and the isolated function with no database of their own (``database=False``): the data is read
apart, in a thread with its own short transactions (``base.outbound.apart``), before the wait; the outcome is kept
apart after it (``reports.block.record``). Nothing of the business's database is held while they work. What the person
reads of a failure is said in plain words; the code's own error stays with the block, on the Hub."""

import dataclasses
import datetime as dt
import json
from dataclasses import dataclass

import pydantic
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import get, operation

from apps.reports import assistant, periods, runner, sources, titles, writer
from apps.reports.models import Report
from apps.reports.queries import BLOCK_NOT_FOUND, find_block, find_report
from apps.reports.schemas import (
    MAX_SOURCES,
    BlockOut,
    BlockRefIn,
    BlockRunIn,
    BlockRunOut,
    PeriodIn,
    RunnerErrorOut,
    SourceIn,
)
from base import operations as platform
from base import outbound
from base.ai import once
from base.business import business_zone
from base.queries.catalog_images import business_language
from base.queries.people import hub_user_of

#: Bytes a call to the function takes at most: Lambda's 6 MB for a synchronous invocation, with room to spare.
MAX_PAYLOAD_BYTES = 6_000_000
UNAVAILABLE = _("The calculation could not be done right now: try again in a moment.")
TOO_LARGE = _("There is too much data in this block to calculate at once: shorten the period or filter more.")
CHANGED = _("This block asks for data its list no longer takes: ask for it again.")
FAILED = _("This block could not be calculated.")
TOO_SLOW = _("The calculation took too long.")
QUOTA = _("You have used the assistant's messages in your plan this month.")
#: What the person reads of a failure, by its reason; any other, ``FAILED``.
PLAIN = {"timeout": TOO_SLOW, "assistant.quota_exceeded": QUOTA, "assistant.unavailable": UNAVAILABLE}
#: A code that ran to its end with nothing to show failed: kept as calculated, its block would open blank. The model
#: that corrects the code hears this; the person reads ``FAILED``.
SHOWED_NOTHING = RunnerErrorOut(
    kind="code_error",
    message="The code ran to its end without showing anything. What it printed is only for you and the person never "
    "sees it: now write the code of the block, which shows the answer with show.text and show.figure, then show.chart "
    "or show.table, never a check of the data.",
)


@dataclass(frozen=True)
class _Ready:
    """What a calculation needs, read before waiting on the function: the data, or why it cannot be read."""

    tenant: str
    params: dict
    data: list[sources.SourceData]
    refused: sources.SourceRefused | None = None
    #: The data as the model that writes the code is told of it.
    told: str = ""
    #: The request and the code of the block a change rewrites.
    before: tuple[str, str] | None = None
    #: The sources the block reads: those asked for a new block, its own for a change; none when they no longer read.
    sources: tuple[SourceIn, ...] = ()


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
    """Asks for a block in words: the Hub writes its code, calculates it and keeps it, new at the end of the report or
    changing the block ``block_id`` names.

    It answers the block with what the assistant hears of it (``told``): its outputs, or why it failed. Writing its code
    spends a message of the assistant; asked from the chat (``for_call``), it counts in the message the chat already
    spent. ``reports.block.recalculate`` calculates a block again without asking anew."""
    period, named = outbound.apart(_period_of, ctx, data)
    ready = outbound.apart(_ready_to_ask, ctx, data)
    code, outcome = _written(ctx, data, ready)
    record = {"report_id": data.report_id, "block_id": data.block_id, "asked": _asked(data, ready, code), "outcome": outcome}
    block = outbound.apart(_keep, ctx, record)
    return {**block, "report_period": period, "told": assistant.told(block, period if named else None)}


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
    """Calculates a block again with the data of now and the code it already has, without the assistant and without
    spending a message.

    The notebook's «Repeat the calculation» and «Retry», opening a report and changing its period use it;
    ``reports.block.run`` asks for a new or changed block in words."""
    code, report_id, ready = outbound.apart(_ready_again, ctx, data.id)
    outcome = _calculate(ready, code)
    return outbound.apart(_keep, ctx, {"report_id": report_id, "block_id": data.id, "outcome": outcome})


def _period_of(ctx: OperationContext, data: BlockRunIn) -> tuple[PeriodIn, bool]:
    """The period the block counts, and whether the request named another than the report's: that one becomes the
    report's (``reports.report.set_period``), for every block, before the block's data is read."""
    report = find_report(hub_user_of(ctx), data.report_id)
    own = PeriodIn(period=report.period, period_from=report.period_from, period_to=report.period_to)
    if data.period is None or data.period == own:
        return own, False
    if data.block_id is not None and not report.blocks.filter(pk=data.block_id).exists():
        raise NotFound(BLOCK_NOT_FOUND)
    op = get("reports.report.set_period")
    op(ctx, op.input.model_validate({"id": data.report_id, **data.period.model_dump()}))
    return data.period, True


def _ready_to_ask(ctx: OperationContext, data: BlockRunIn) -> _Ready:
    """What asking for ``data`` reads: a change reads the block's own sources, and with them those the chat names that
    the block does not read yet."""
    report = find_report(hub_user_of(ctx), data.report_id)
    asked, own, before = data.sources, None, None
    if data.block_id is not None:
        block = report.blocks.filter(pk=data.block_id).first()
        if block is None:
            raise NotFound(BLOCK_NOT_FOUND)
        own, before = _sources_of(block), None if data.again else (block.request, block.code)
        if own is None:
            return _Ready(_tenant(ctx), {}, [], _no_longer_read(), before=before)
        asked = _with_added(own, data.sources)
    ready = _read(ctx, report, asked)
    told = "; ".join(_told_of(ctx, sources.narrowed(item, report.sources), report.sources) for item in asked)
    # Data a change could not read is not kept with the block: it goes on reading its own.
    kept = own if own is not None and ready.refused is not None else asked
    return dataclasses.replace(ready, told=told, before=before, sources=tuple(kept))


def _asked(data: BlockRunIn, ready: _Ready, code: str) -> dict | None:
    """The block asked for, as it is kept: a change keeps its title, unless the person asked for a new one, and its
    sources; a new block is titled with what was asked, without the period it names (``titles``). A block whose
    sources no longer read keeps what it was."""
    if not ready.sources:
        return None
    asked = titles.without_period(data.request) if data.block_id is None else data.request
    title = data.title or (ready.before[0] if ready.before else asked)
    return {"request": title, "sources": [item.model_dump() for item in ready.sources], "code": code}


def _told_of(ctx: OperationContext, asked: SourceIn, starting: list[dict]) -> str:
    source = sources.source_of(asked.key, starting)
    return f'"{asked.key}" with {json.dumps(asked.params, ensure_ascii=False)}: {assistant.source_text(ctx, source)}'


def _written(ctx: OperationContext, data: BlockRunIn, ready: _Ready) -> tuple[str, dict]:
    """The code written for ``data`` and the outcome of running it; with no data to calculate on, none is written."""
    kept = ready.before[1] if ready.before else ""
    if ready.refused is not None or all(item.rows == 0 for item in ready.data):
        return kept, _calculate(ready, kept)
    asked = writer.Asked(request=data.request, data=ready.told, params=ready.params, before=ready.before)
    chat = once.ForCall(**data.for_call.model_dump()) if data.for_call else None
    try:
        written = writer.write(ctx.scope.key, asked, lambda code: _calculate(ready, code), for_call=chat)
    except writer.NotWritten as failed:
        return kept, _failed(failed.reason, gettext(PLAIN.get(failed.reason, FAILED)))
    return written.code, {**written.outcome, "corrected": written.corrected}


def _ready_again(ctx: OperationContext, block_id) -> tuple[str, object, _Ready]:
    block = find_block(hub_user_of(ctx), block_id)
    asked = _sources_of(block)
    if asked is None:
        return block.code, block.report_id, _Ready(_tenant(ctx), {}, [], _no_longer_read())
    return block.code, block.report_id, _read(ctx, block.report, asked)


def _sources_of(block) -> list[SourceIn] | None:
    """The sources ``block`` reads, as it keeps them; none when their lists no longer take them."""
    try:
        return [SourceIn.model_validate(item) for item in block.sources]
    except pydantic.ValidationError:
        return None


def _with_added(own: list[SourceIn], named: list[SourceIn]) -> list[SourceIn]:
    """The block's ``own`` sources, untouched, then those of ``named`` it does not read, up to what a block holds: a
    change adds the data it asks for and never drops nor refilters the block's."""
    kept = list(own)
    for item in named:
        if len(kept) < MAX_SOURCES and item.key not in {source.key for source in kept}:
            kept.append(item)
    return kept


def _no_longer_read() -> sources.SourceRefused:
    return sources.SourceRefused("source_unavailable", gettext(CHANGED))


def _read(ctx: OperationContext, report: Report, asked: list[SourceIn]) -> _Ready:
    """The data of ``asked`` for ``ctx``'s person, narrowed by the data ``report`` was opened with and in its period
    on the business's clock; and the code's ``params``: that period, also in the words of a sentence, and the business's
    language and currency for its texts and amounts."""
    today = periods.today(business_zone())
    start, end = periods.resolve(report.period, report.period_from, report.period_to, today=today)
    language = business_language(ctx)
    params = {
        "period": report.period or None,
        "date_from": _iso(start),
        "date_to": _iso(end),
        "period_in_words": periods.in_words(start, end, language),
        "today": today.isoformat(),
        "language": language,
        "currency": platform.business_currency(ctx.scope),
    }
    try:
        data = [sources.read(ctx, sources.narrowed(item, report.sources), (start, end), report.sources) for item in asked]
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
    if answer.ok and any(_readable(output) for output in answer.outputs):
        outputs = [_as_read(output.model_dump(), ready.params["period_in_words"]) for output in answer.outputs]
        return {"status": "done", "outputs": outputs, "stdout": answer.stdout, "duration_ms": answer.duration_ms}
    error = answer.error or SHOWED_NOTHING
    return {
        **_failed(error.kind, gettext(PLAIN.get(error.kind, FAILED))),
        # The code's own error, for the model that corrects it and for whoever looks after the Hub: never shown.
        "traceback": f"{error.message}\n{error.traceback}".strip(),
        "stdout": answer.stdout,
        "duration_ms": answer.duration_ms,
    }


def _readable(output) -> bool:
    """Whether ``output`` shows the person something: any piece but a blank sentence."""
    return output.type != "text" or bool(output.text.strip())


def _as_read(output: dict, period: str | None) -> dict:
    """``output`` as the person reads it: a sentence names ``period`` with one preposition."""
    if output["type"] != "text":
        return output
    return {**output, "text": periods.with_one_preposition(output["text"], period)}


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
