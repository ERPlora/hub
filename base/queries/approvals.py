"""The record of approvals, its export and who may approve (``base.approval.*``)."""

import csv
import io

from django.db.models import BooleanField, ExpressionWrapper, Q
from django.utils import timezone
from django.utils.translation import gettext, pgettext
from live.context import OperationContext
from live.meta import all_live_app_configs
from live.operations import AI, operation

from base import approvals as approval_rules, blueprint, business
from base.models.approvals import Approval
from base.ordering import list_order
from base.permissions import ADMINISTER_HUB, VIEW_HOME, access_for
from base.schemas.approvals import ApprovalExportIn, ApprovalExportOut, ApprovalListIn, ApprovalListOut, ApproversIn, ApproversOut
from base.text_search import contains_text
from base.who_acted import name_on_paper

from .access import pin_people
from .people import faces_of


# ── People and permissions: a manager's approval ───────────────────────────────────────────────────────────────────

#: What each column of the list sorts by: «Status» puts the approvals never used apart from the actions done.
APPROVAL_ORDER = {
    "at": ("created_at",),
    "approved_by": ("approved_by_name", "created_at"),
    "requested_by": ("requested_by_name", "created_at"),
    "way": ("way", "created_at"),
    "used": (ExpressionWrapper(Q(used_at__isnull=False), output_field=BooleanField()), "created_at"),
}


def holds(user, scope, permission: str) -> bool:
    """Whether ``user`` holds ``permission`` on ``scope``, as ``@operation`` asks it (wildcards included)."""
    return OperationContext(scope=scope, actor=user, permissions=access_for(user, scope)).has(permission)


def approval_action(operation: str, figures: dict | None = None, currency: str | None = None) -> str:
    """What an approval approved, in words: the app's own (with the ``figures`` of what it let through, in the active
    language and in ``currency``, when its app says it with them), else «An action of <app>», else that nobody names
    it now."""
    found = approval_rules.approvable(operation)
    if found is not None:
        return approval_rules.label_of(found[0], figures, currency=currency) or found[1]
    config = next((c for c in all_live_app_configs() if c.label == operation.split(".", 1)[0]), None)
    if config is not None:
        return gettext("An action of %(app)s") % {"app": config.verbose_name}
    return gettext("An action no app names now")


@operation(
    "base.approval.list",
    kind="query",
    permission=ADMINISTER_HUB,
    input=ApprovalListIn,
    output=ApprovalListOut,
    ai=AI(
        description=(
            "Lists, a page at a time and the newest first, the actions that need a manager's approval, the ones "
            "approved with a PIN or badge and the ones done by somebody who needed no approval: when, what in words, "
            "who, who approved it, how, and whether it was done; searches and filters them as the export does."
        ),
        asks={
            "en": (
                "who approved that discount?",
                "show me today's approvals",
                "what did the manager authorise with their PIN?",
            ),
            "es": (
                "¿quién aprobó la anulación de ayer?",
                "enséñame las aprobaciones de hoy",
                "¿qué ha autorizado el encargado con su PIN?",
            ),
        },
    ),
)
def approval_list(ctx: OperationContext, data: ApprovalListIn) -> dict:
    """A page of the record of approvals, newest first by default. It holds the actions approved with a manager's PIN or
    badge and those done by someone who needed no approval, in words, with who, how and whether they were done.

    Read only. It searches and filters as base.approval.export does, which gives every action they keep as a CSV file.
    """
    currency = _currency_of_figures(ctx)
    kept = _approvals_kept(data, currency)
    order = list_order(*APPROVAL_ORDER[data.sort], descending=data.dir == "desc")
    rows = list(kept.order_by(*order)[data.offset : data.offset + data.limit])
    return {
        "total": kept.count(),
        "actions": [
            {"operation": name, "label": approval_action(name)}
            for name in Approval.objects.order_by().values_list("operation", flat=True).distinct()
        ],
        "approvals": [
            {
                "id": row.id,
                "at": row.created_at,
                "action": approval_action(row.operation, row.figures, currency),
                "operation_label": approval_action(row.operation),
                "operation": row.operation,
                "requested_by": row.requested_by_name,
                "approved_by": row.approved_by_name,
                "way": row.way,
                "used": row.used_at is not None,
                "used_at": row.used_at,
            }
            for row in rows
        ]
    }


def _currency_of_figures(ctx: OperationContext) -> str | None:
    """The business's currency, only read when some action of the record carries figures to say in it."""
    return approval_rules.currency_of(ctx.scope) if Approval.objects.filter(figures__isnull=False).exists() else None


def _approvals_kept(data: ApprovalExportIn, currency: str | None):
    """The record with the list's search and filters: the days in the business's time zone, the search on what the list
    shows (the action in words, with its figures, and the two names), in any case."""
    rows = Approval.objects.order_by("-created_at", "-id")
    if data.at_from:
        rows = rows.filter(created_at__date__gte=data.at_from)
    if data.at_to:
        rows = rows.filter(created_at__date__lte=data.at_to)
    if data.operation:
        rows = rows.filter(operation=data.operation)
    if data.way:
        rows = rows.filter(way=data.way)
    if data.used is not None:
        rows = rows.filter(used_at__isnull=not data.used)
    needle = data.search.strip()
    if needle:
        named = [
            name
            for name in rows.order_by().values_list("operation", flat=True).distinct()
            if needle.lower() in approval_action(name).lower()
        ]
        figured = [
            pk
            for pk, name, figures in rows.filter(figures__isnull=False).values_list("id", "operation", "figures")
            if needle.lower() in approval_action(name, figures, currency).lower()
        ]
        rows = rows.filter(
            contains_text(needle, "requested_by_name", "approved_by_name")
            | Q(operation__in=named)
            | Q(id__in=figured)
        )
    return rows


def _approval_cell(text: str) -> str:
    """A cell a spreadsheet must not run: an apostrophe in front of what it would read as a formula."""
    return f"'{text}" if text.startswith(blueprint.datasets.FORMULA_STARTS) else text


@operation(
    "base.approval.export",
    kind="query",
    permission=ADMINISTER_HUB,
    input=ApprovalExportIn,
    output=ApprovalExportOut,
    ai=AI(
        description=(
            "Exports the record of approvals as a CSV file, the newest first, with the search and the filters of "
            "Employees › Approvals (days, action, PIN, badge or no approval needed, done or not): when, what in words, "
            "who approved it, who, how and whether it was done. It names people of the business."
        ),
        asks={
            "en": ("show me last month's manager approvals", "list the approvals made with a badge this week"),
            "es": ("enséñame las autorizaciones del mes pasado", "¿qué se aprobó con placa esta semana?"),
        },
    ),
)
def approval_export(ctx: OperationContext, data: ApprovalExportIn) -> dict:
    """The record of approvals as a CSV file in the person's language: every action the search and filters keep, not
    only one page, newest first.

    Same search and filters as base.approval.list. It names people of the business."""
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\r\n")
    writer.writerow(
        [
            pgettext("approvals export", "When"),
            pgettext("approvals export", "Action"),
            pgettext("approvals export", "Approved by"),
            pgettext("approvals export", "Who"),
            pgettext("approvals export", "With"),
            pgettext("approvals export", "State"),
        ]
    )
    count = 0
    currency = _currency_of_figures(ctx)
    for row in _approvals_kept(data, currency):
        writer.writerow(
            [
                timezone.localtime(row.created_at, business.business_zone()).strftime("%Y-%m-%d %H:%M"),
                _approval_cell(approval_action(row.operation, row.figures, currency)),
                _approval_cell(row.approved_by_name),
                _approval_cell(name_on_paper(row.requested_by_name)),
                str(Approval.Way(row.way).label),
                pgettext("approvals export", "Done") if row.used_at else pgettext("approvals export", "Not done"),
            ]
        )
        count += 1
    filename = f"{pgettext('file name', 'approvals')}.csv"
    return {"filename": filename, "content_type": "text/csv", "rows": count, "csv": buffer.getvalue()}


@operation(
    "base.approval.approvers",
    kind="query",
    permission=VIEW_HOME,
    input=ApproversIn,
    output=ApproversOut,
    ai={
        "description": "Not an assistant tool: names who of the business can approve one refused action with their "
        "PIN (they hold its permission and have a PIN), for the approval dialog."
    },
)
def approval_approvers(ctx: OperationContext, data: ApproversIn) -> dict:
    """Who of the business can approve a refused action with their PIN: the people who hold its permission and have a
    PIN. Each by name and initials, with their PIN's length.

    Nobody for an action no app offers to approve."""
    found = approval_rules.approvable(data.operation)
    if found is None:
        return {"people": []}
    op = found[0]
    approvers = [(credential, user) for credential, user in pin_people(ctx.scope.key) if holds(user, ctx.scope, op.permission)]
    return {"people": faces_of(ctx.scope, approvers)}
