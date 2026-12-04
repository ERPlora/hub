"""The writes on reports: open a notebook, save it, rename it, change its period, duplicate it and delete it."""

from django.utils import timezone
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.reports import events
from apps.reports.models import Block, Report
from apps.reports.queries import find_report, report_out
from apps.reports.services.blocks import KEPT
from apps.reports.schemas import (
    DeletedOut,
    ReportCreateIn,
    ReportOut,
    ReportPeriodIn,
    ReportRefIn,
    ReportRenameIn,
    ReportTitleIn,
)
from base.services.sessions import acting_hub_user

COPY = _("%(title)s (copy)")


# Not an assistant tool: the notebook opens with it, from «New report» or «Analyze» on a list.
@operation(
    "reports.report.create",
    kind="command",
    permission="reports.manage",
    input=ReportCreateIn,
    output=ReportOut,
    ai=INTERNAL,
)
def create_report(ctx: OperationContext, data: ReportCreateIn) -> dict:
    """A notebook, unsaved and its opener's; the one they had left unsaved goes, so each person has one at most."""
    me = acting_hub_user(ctx)
    Report.objects.filter(saved_at__isnull=True, created_by=me).delete()
    report = Report.objects.create(
        title=data.title.strip(),
        created_by=me,
        sources=[source.model_dump() for source in data.sources],
        period=data.period,
        period_from=data.period_from,
        period_to=data.period_to,
    )
    record_event(ctx, events.REPORT_CREATED, {"id": str(report.pk)})
    return report_out(report, me)


# Not an assistant tool: «Save to Reports» in the notebook.
@operation(
    "reports.report.save",
    kind="command",
    permission="reports.manage",
    input=ReportTitleIn,
    output=ReportOut,
    ai=INTERNAL,
)
def save_report(ctx: OperationContext, data: ReportTitleIn) -> dict:
    me = acting_hub_user(ctx)
    report = find_report(me, data.id, lock=True)
    report.title = data.title
    report.saved_at = report.saved_at or timezone.now()
    report.save(update_fields=["title", "saved_at", "updated_at"])
    record_event(ctx, events.REPORT_UPDATED, {"id": str(report.pk)})
    return report_out(report, me)


@operation(
    "reports.report.rename",
    kind="command",
    permission="reports.manage",
    input=ReportRenameIn,
    output=ReportOut,
    ai={
        "description": "Renames a saved report, by its id or its name, to a new title of up to 120 characters.",
        "risk": "normal",
        "check": "reports.report.detail",
        "asks": {
            "en": ("rename my November report to «November at a glance»", "call the staff report «Team of the month»"),
            "es": (
                "cambia el nombre del informe Noviembre a «Resumen de noviembre»",
                "ponle de título «Equipo del mes» al informe de los empleados",
            ),
        },
    },
)
def rename_report(ctx: OperationContext, data: ReportRenameIn) -> dict:
    me = acting_hub_user(ctx)
    report = find_report(me, data, lock=True)
    report.title = data.title
    report.save(update_fields=["title", "updated_at"])
    record_event(ctx, events.REPORT_UPDATED, {"id": str(report.pk)})
    return report_out(report, me)


# Not an assistant tool: the period chip of the notebook, which recalculates its blocks after it.
@operation(
    "reports.report.set_period",
    kind="command",
    permission="reports.manage",
    input=ReportPeriodIn,
    output=ReportOut,
    ai=INTERNAL,
)
def set_period(ctx: OperationContext, data: ReportPeriodIn) -> dict:
    me = acting_hub_user(ctx)
    report = find_report(me, data.id, lock=True)
    report.period, report.period_from, report.period_to = data.period, data.period_from, data.period_to
    report.save(update_fields=["period", "period_from", "period_to", "updated_at"])
    record_event(ctx, events.REPORT_UPDATED, {"id": str(report.pk)})
    return report_out(report, me)


@operation(
    "reports.report.duplicate",
    kind="command",
    permission="reports.manage",
    input=ReportRefIn,
    output=ReportOut,
    ai={
        "description": "Duplicates a report, by its id or its name, with its blocks: the copy is saved with the title "
        "followed by «(copy)».",
        "risk": "normal",
        "check": "reports.report.detail",
        "asks": {
            "en": ("duplicate my November report", "make a copy of the report about the staff"),
            "es": ("duplica el informe de noviembre", "haz una copia del informe de los empleados"),
        },
    },
)
def duplicate_report(ctx: OperationContext, data: ReportRefIn) -> dict:
    me = acting_hub_user(ctx)
    original = find_report(me, data)
    room = 120 - len(gettext(COPY) % {"title": ""})
    copy = Report.objects.create(
        title=gettext(COPY) % {"title": original.title[:room]},
        saved_at=timezone.now(),
        created_by=me,
        sources=original.sources,
        period=original.period,
        period_from=original.period_from,
        period_to=original.period_to,
    )
    Block.objects.bulk_create(
        Block(report=copy, position=block.position, **{field: getattr(block, field) for field in KEPT})
        for block in original.blocks.order_by("position", "id")
    )
    record_event(ctx, events.REPORT_CREATED, {"id": str(copy.pk)})
    return report_out(copy, me)


@operation(
    "reports.report.delete",
    kind="command",
    permission="reports.manage",
    input=ReportRefIn,
    output=DeletedOut,
    ai={
        "description": "Deletes a report, by its id or its name, together with all its blocks. It cannot be undone.",
        "risk": "high",
        "check": "reports.report.detail",
        "asks": {
            "en": ("delete my November report", "remove the report about the staff for good"),
            "es": ("borra el informe de noviembre", "elimina para siempre el informe de los empleados"),
        },
    },
)
def delete_report(ctx: OperationContext, data: ReportRefIn) -> dict:
    report = find_report(acting_hub_user(ctx), data, lock=True)
    report_id = report.pk
    report.delete()
    record_event(ctx, events.REPORT_DELETED, {"id": str(report_id)})
    return {"id": report_id}
