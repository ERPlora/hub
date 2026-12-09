"""The sending to the accountant (EXPENSE-F18): which period goes next and from when, and how the last one ended.

A period is a month or a quarter of the business's calendar. It goes on the 1st after it ends, at midnight in the
business's zone, once to each email, and only when it ends after the sending started (``Settings.sending_since``).
"""

import datetime as dt
from dataclasses import dataclass

from django.db.models import Min
from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.expense.models import PeriodEmail, Settings
from apps.expense.queries.expenses import SYSTEM
from apps.expense.schemas import NothingIn
from apps.invoice.revenue_periods import months_back
from base.business import business_zone
from base.schemas.scheduler import PendingOut

MONTHS = {Settings.Every.MONTH: 1, Settings.Every.QUARTER: 3}
#: An email nobody took in this time is handed over again; one sending for longer is kept as not confirmed.
QUEUED_AT_MOST = dt.timedelta(minutes=10)
SENDING_AT_MOST = dt.timedelta(minutes=30)


@dataclass(frozen=True)
class Due:
    at: dt.datetime
    period_from: dt.date
    period_to: dt.date


def current_settings() -> Settings:
    """The business's row, or an unsaved one with the factory values."""
    return Settings.objects.first() or Settings()


def period_of(day: dt.date, every: str) -> tuple[dt.date, dt.date]:
    """The month or the quarter ``day`` falls in: its first and its last day."""
    months = MONTHS[every]
    first = dt.date(day.year, (day.month - 1) // months * months + 1, 1)
    return first, months_back(first, -months) - dt.timedelta(days=1)


def midnight(day: dt.date) -> dt.datetime:
    return dt.datetime.combine(day, dt.time(), tzinfo=business_zone())


def due_period(settings: Settings, now: dt.datetime) -> Due | None:
    """The period to send next and from when: the one that has just ended while it is still unsent, else the running
    one; none while the sending is off."""
    if not (settings.send_enabled and settings.send_to and settings.sending_since):
        return None
    running = period_of(timezone.localtime(now, business_zone()).date(), settings.send_every)
    ended = period_of(running[0] - dt.timedelta(days=1), settings.send_every)
    unsent = not PeriodEmail.objects.filter(period_from=ended[0], period_to=ended[1]).exists()
    if settings.sending_since < midnight(running[0]) and unsent:
        return Due(midnight(running[0]), *ended)
    return Due(midnight(running[1] + dt.timedelta(days=1)), *running)


def next_send(settings: Settings, now: dt.datetime) -> dict | None:
    due = due_period(settings, now)
    if due is None:
        return None
    on = timezone.localtime(max(due.at, now), business_zone()).date()
    return {"on": on, "period_from": due.period_from, "period_to": due.period_to}


def last_send() -> dict | None:
    """The latest period that went, or was to go, with each of its emails."""
    latest = PeriodEmail.objects.order_by("-period_to", "-period_from").first()
    if latest is None:
        return None
    emails = PeriodEmail.objects.filter(period_from=latest.period_from, period_to=latest.period_to).order_by("to_address")
    return {
        "period_from": latest.period_from,
        "period_to": latest.period_to,
        "emails": [{"to_address": e.to_address, "status": e.status, "failure": e.failure} for e in emails],
    }


def oldest(status: str) -> dt.datetime | None:
    return PeriodEmail.objects.filter(status=status).aggregate(at=Min("status_at"))["at"]


@operation(
    "expense.period_email.next_due",
    kind="query",
    permission=SYSTEM,
    input=NothingIn,
    output=PendingOut,
    ai=INTERNAL,
)
def next_due(ctx: OperationContext, data: NothingIn) -> dict:
    """The first of: the 1st after the period to send, an email nobody took and one stuck sending."""
    due = due_period(current_settings(), timezone.now())
    queued, sending = oldest(PeriodEmail.Status.QUEUED), oldest(PeriodEmail.Status.SENDING)
    times = [due and due.at, queued and queued + QUEUED_AT_MOST, sending and sending + SENDING_AT_MOST]
    return {"at": min((at for at in times if at), default=None)}
