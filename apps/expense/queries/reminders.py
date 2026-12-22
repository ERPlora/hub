"""The reminder of the expenses to pay (EXPENSE-F19): what the bell counts, read with the business's settings."""

import datetime as dt

from django.db.models import Count, Min
from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.expense.models import Settings
from apps.expense.queries.expenses import MANAGE
from apps.expense.queries.sending import current_settings
from apps.expense.queries.unpaid import overdue, unpaid_due
from apps.expense.schemas import NothingIn
from apps.expense.schemas.settings import DueCountOut
from base.business import business_zone


def due_counts(settings: Settings) -> dict | None:
    """With the reminder on, how many unpaid expenses fall due within its days or are overdue, and the oldest date."""
    if not settings.remind_enabled:
        return None
    today = timezone.localdate(timezone=business_zone())
    due = unpaid_due().filter(due_date__lte=today + dt.timedelta(days=settings.remind_days))
    return due.aggregate(count=Count("id"), overdue=Count("id", filter=overdue()), earliest=Min("due_date"))


@operation(
    "expense.expense.count_due",
    kind="query",
    permission=MANAGE,
    input=NothingIn,
    output=DueCountOut,
    ai=INTERNAL,
)
def count_due(ctx: OperationContext, data: NothingIn) -> dict:
    return due_counts(current_settings()) or {"count": 0, "overdue": 0, "earliest": None}
