"""The writes on reports: open a notebook, save it, rename it, change its period, duplicate it and delete it."""

from django.utils import timezone
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.reports import assistant_cards, events
from apps.reports.models import Block, Report
from apps.reports.opening import opening
from apps.reports.queries import find_report, report_out
from apps.reports.services.attempts import report_before
from apps.reports.services.blocks import KEPT
from apps.reports.schemas import (
    DeletedOut,
    ReportCreateIn,
    ReportDuplicateIn,
    ReportOut,
    ReportPeriodIn,
    ReportRefIn,
    ReportTitleIn,
)
from base.attempts import attempt_of, saved_once
from base.services.sessions import acting_hub_user

COPY = _("Copy of %(title)s")


@operation(
    "reports.report.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=ReportCreateIn,
    output=ReportOut,
    ai={
        "description": "Opens a new empty report, the person's alone until it is saved with its name, and in place of "
        "the one they had left unsaved. Its blocks are asked for on its own page of Reports, where the person writes "
        "what to see: this adds none.",
        "items": {"sources": assistant_cards.opened_with},
        "summary": assistant_cards.new_report,
    },
)
def create_report(ctx: OperationContext, data: ReportCreateIn) -> dict:
    """Opens a new empty report, a notebook only the person sees until it is saved with its name, in place of the one they
    had left unsaved.

    Each person has one unsaved notebook at most. It adds no block: ``reports.block.run`` asks for them. A screen's list
    with its filters can open it (``sources``); without one, its blocks read any data."""
    me = acting_hub_user(ctx)
    Report.objects.filter(saved_at__isnull=True, created_by=me).delete()
    start = opening(data)
    report = Report.objects.create(
        title=data.title.strip(),
        created_by=me,
        sources=start.sources,
        period=start.period,
        period_from=start.period_from,
        period_to=start.period_to,
    )
    record_event(ctx, events.REPORT_CREATED, {"id": str(report.pk)})
    return report_out(report, me)


@operation(
    "reports.report.save",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=ReportTitleIn,
    output=ReportOut,
)
def save_report(ctx: OperationContext, data: ReportTitleIn) -> dict:
    """Saves with its name a report that was open and unsaved, for everybody who can see Reports.

    Saving one already saved keeps its new name and who saved it last. ``reports.report.rename`` only changes the name."""
    me = acting_hub_user(ctx)
    report = find_report(me, data.id, lock=True)
    report.title = data.title
    report.saved_at = timezone.now()
    report.saved_by = me
    report.save(update_fields=["title", "saved_at", "saved_by", "updated_at"])
    record_event(ctx, events.REPORT_UPDATED, {"id": str(report.pk)})
    return report_out(report, me)


@operation(
    "reports.report.rename",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=ReportTitleIn,
    output=ReportOut,
)
def rename_report(ctx: OperationContext, data: ReportTitleIn) -> dict:
    """Changes the name of a report; unlike ``reports.report.save``, an unsaved notebook stays unsaved."""
    me = acting_hub_user(ctx)
    report = find_report(me, data.id, lock=True)
    report.title = data.title
    report.save(update_fields=["title", "updated_at"])
    record_event(ctx, events.REPORT_UPDATED, {"id": str(report.pk)})
    return report_out(report, me)


@operation(
    "reports.report.set_period",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=ReportPeriodIn,
    output=ReportOut,
    ai={
        "description": "Changes the period of a report, which sets the dates of all its blocks. Their results stay as "
        "they were until the person opens the report on its page of Reports, which calculates every block again.",
        "summary": assistant_cards.with_every_date_said,
    },
)
def set_period(ctx: OperationContext, data: ReportPeriodIn) -> dict:
    """Changes the period of a report, which sets the dates of all its blocks.

    Their results stay as they were until the report is opened on its page of Reports, which calculates every block
    again."""
    me = acting_hub_user(ctx)
    report = find_report(me, data.id, lock=True)
    report.period, report.period_from, report.period_to = data.period, data.period_from, data.period_to
    report.save(update_fields=["period", "period_from", "period_to", "updated_at"])
    record_event(ctx, events.REPORT_UPDATED, {"id": str(report.pk)})
    return report_out(report, me)


@operation(
    "reports.report.duplicate",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=ReportDuplicateIn,
    output=ReportOut,
)
def duplicate_report(ctx: OperationContext, data: ReportDuplicateIn) -> dict:
    """Copies a report with all its blocks, already saved, with a name that says it is a copy.

    Sent again with the same ``attempt_key``, it answers the copy it made."""
    me = acting_hub_user(ctx)
    if (already := report_before(data)) is not None:
        return report_out(already, me)
    original = find_report(me, data.id)
    room = 120 - len(gettext(COPY) % {"title": ""})
    copy = Report(
        title=gettext(COPY) % {"title": original.title[:room]},
        saved_at=timezone.now(),
        saved_by=me,
        created_by=me,
        sources=original.sources,
        period=original.period,
        period_from=original.period_from,
        period_to=original.period_to,
        **attempt_of(data),
    )

    def keep(new: Report) -> None:
        new.save()
        Block.objects.bulk_create(
            Block(report=new, position=block.position, **{field: getattr(block, field) for field in KEPT})
            for block in original.blocks.order_by("position", "id")
        )

    copy, made = saved_once(copy, lambda: report_before(data), keep)
    if not made:
        return report_out(copy, me)
    record_event(ctx, events.REPORT_CREATED, {"id": str(copy.pk)})
    return report_out(copy, me)


@operation(
    "reports.report.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    permission="reports.manage",
    input=ReportRefIn,
    output=DeletedOut,
    ai={
        "description": "Deletes a report for good, with all its blocks.",
        "risk": "high",
        "check": "reports.report.find",
    },
)
def delete_report(ctx: OperationContext, data: ReportRefIn) -> dict:
    """Deletes a report for good, with all its blocks; ``reports.block.delete`` deletes one block alone."""
    report = find_report(acting_hub_user(ctx), data.id, lock=True)
    report_id = report.pk
    report.delete()
    record_event(ctx, events.REPORT_DELETED, {"id": str(report_id)})
    return {"id": report_id}
