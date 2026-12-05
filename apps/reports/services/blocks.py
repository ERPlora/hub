"""The writes on a report's blocks: keep a calculation's outcome, keep the chart chosen, put it on the Home or take it
off, duplicate, move and delete.

Every write on a block holds its report's row first (``find_block(lock=True)``), so two writes never shuffle the
order of one report at once."""

from django.db.models import F, Max
from django.utils import timezone
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation
from live.outbox import record_event

from apps.reports import events
from apps.reports.assistant import CODE_FAILURES
from apps.reports.models import Block, Report
from apps.reports.queries import BLOCK_NOT_FOUND, block_out, find_block, find_report
from apps.reports.schemas import BlockChartIn, BlockMoveIn, BlockOut, BlockRecordIn, BlockRefIn, DeletedOut, OutcomeIn
from base.services.sessions import acting_hub_user

#: What a block keeps beyond its report and its place: a duplicate carries all of it.
KEPT = (
    "request", "code", "sources", "chart", "status", "outputs", "stdout", "error_code", "error_message", "traceback",
    "duration_ms", "corrected", "calculated_at", "calculated_by",
)


@operation(
    "reports.block.record",
    kind="command",
    permission="reports.view",
    input=BlockRecordIn,
    output=BlockOut,
    ai={
        "description": "Not an assistant tool, and no route: reports.block.run and reports.block.recalculate keep "
        "with it what they calculated, once the function answered.",
        "risk": "high",
    },
)
def record_block(ctx: OperationContext, data: BlockRecordIn) -> dict:
    """The outcome kept with its block, signed by whoever calculated it. With ``asked``, the block it asked for: a new
    one at the end, or the one it changes; one that failed in its code and comes back right with the same request
    corrected itself."""
    me = acting_hub_user(ctx)
    report = find_report(me, data.report_id, lock=True)
    block = _of_report(report, data.block_id) if data.block_id else _next(report)
    corrected = _corrects(block, data)
    if data.asked is not None:
        block.request = data.asked.request
        block.code = data.asked.code
        block.sources = [source.model_dump() for source in data.asked.sources]
        _touch(report)
    _keep(block, data.outcome)
    block.corrected = corrected
    block.calculated_by = me
    block.save()
    record_event(ctx, events.BLOCK_CALCULATED, {"id": str(block.pk), "report_id": str(report.pk)})
    return block_out(block, me)


@operation(
    "reports.block.set_chart",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=BlockChartIn,
    output=BlockOut,
    ai={
        "description": "Not an assistant tool: the chart kinds of a block in the notebook.",
        "risk": "high",
    },
)
def set_chart(ctx: OperationContext, data: BlockChartIn) -> dict:
    me = acting_hub_user(ctx)
    block = find_block(me, data.id, lock=True)
    block.chart = data.chart
    block.save(update_fields=["chart"])
    record_event(ctx, events.BLOCK_UPDATED, {"id": str(block.pk), "report_id": str(block.report_id)})
    return block_out(block, me)


@operation(
    "reports.block.pin",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=BlockRefIn,
    output=BlockOut,
    ai={
        "description": "Not an assistant tool: «Put on Home» in a block's menu.",
        "risk": "high",
    },
)
def pin_block(ctx: OperationContext, data: BlockRefIn) -> dict:
    return _set_pinned(ctx, data, pinned=True)


@operation(
    "reports.block.unpin",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=BlockRefIn,
    output=BlockOut,
    ai={
        "description": "Not an assistant tool: «Remove from Home» in a block's menu.",
        "risk": "high",
    },
)
def unpin_block(ctx: OperationContext, data: BlockRefIn) -> dict:
    return _set_pinned(ctx, data, pinned=False)


@operation(
    "reports.block.duplicate",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=BlockRefIn,
    output=BlockOut,
    ai={
        "description": "Not an assistant tool: «Duplicate» in a block's menu.",
        "risk": "high",
    },
)
def duplicate_block(ctx: OperationContext, data: BlockRefIn) -> dict:
    me = acting_hub_user(ctx)
    original = find_block(me, data.id, lock=True)
    Block.objects.filter(report_id=original.report_id, position__gt=original.position).update(position=F("position") + 1)
    copy = Block.objects.create(
        report_id=original.report_id,
        position=original.position + 1,
        **{field: getattr(original, field) for field in KEPT},
    )
    _touch(original.report)
    record_event(ctx, events.BLOCK_CREATED, {"id": str(copy.pk), "report_id": str(copy.report_id)})
    return block_out(copy, me)


@operation(
    "reports.block.move",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=BlockMoveIn,
    output=BlockOut,
    ai={
        "description": "Not an assistant tool: «Move up» and «Move down» in a block's menu.",
        "risk": "high",
    },
)
def move_block(ctx: OperationContext, data: BlockMoveIn) -> dict:
    me = acting_hub_user(ctx)
    block = find_block(me, data.id, lock=True)
    order = [other for other in block.report.blocks.order_by("position", "id") if other.pk != block.pk]
    order.insert(min(data.position, len(order) + 1) - 1, block)
    moved = [item for position, item in enumerate(order, start=1) if item.position != position]
    for position, item in enumerate(order, start=1):
        item.position = position
    Block.objects.bulk_update(moved, ["position"])
    if moved:
        _touch(block.report)
        record_event(ctx, events.BLOCK_UPDATED, {"id": str(block.pk), "report_id": str(block.report_id)})
    return block_out(block, me)


@operation(
    "reports.block.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=BlockRefIn,
    output=DeletedOut,
    ai={
        "description": "Not an assistant tool: «Delete» in a block's menu.",
        "risk": "high",
    },
)
def delete_block(ctx: OperationContext, data: BlockRefIn) -> dict:
    block = find_block(acting_hub_user(ctx), data.id, lock=True)
    report_id = block.report_id
    block.delete()
    Block.objects.filter(report_id=block.report_id, position__gt=block.position).update(position=F("position") - 1)
    _touch(block.report)
    record_event(ctx, events.BLOCK_DELETED, {"id": str(data.id), "report_id": str(report_id)})
    return {"id": data.id}


def _set_pinned(ctx: OperationContext, data: BlockRefIn, *, pinned: bool) -> dict:
    me = acting_hub_user(ctx)
    block = find_block(me, data.id, lock=True)
    block.pinned = pinned
    block.save(update_fields=["pinned"])
    record_event(ctx, events.BLOCK_UPDATED, {"id": str(block.pk), "report_id": str(block.report_id)})
    return block_out(block, me)


def _of_report(report: Report, block_id) -> Block:
    block = report.blocks.filter(pk=block_id).first()
    if block is None:
        raise NotFound(BLOCK_NOT_FOUND)
    return block


def _next(report: Report) -> Block:
    last = report.blocks.aggregate(last=Max("position"))["last"] or 0
    return Block(report=report, position=last + 1)


def _corrects(block: Block, data: BlockRecordIn) -> bool:
    """Whether ``data`` is the right code for ``block`` after its code failed, asked again with the same request."""
    return (
        data.asked is not None
        and not block._state.adding
        and block.error_code in CODE_FAILURES
        and block.request == data.asked.request
        and data.outcome.status == Block.Status.DONE
    )


def _keep(block: Block, outcome: OutcomeIn) -> None:
    block.status = outcome.status
    block.outputs = [output.model_dump() for output in outcome.outputs]
    block.stdout = outcome.stdout
    block.error_code = outcome.error_code
    block.error_message = outcome.error_message
    block.traceback = outcome.traceback
    block.duration_ms = outcome.duration_ms
    block.calculated_at = timezone.now()


def _touch(report: Report) -> None:
    """The report changed: it goes first in the list of reports."""
    Report.objects.filter(pk=report.pk).update(updated_at=timezone.now())
