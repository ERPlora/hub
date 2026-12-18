"""The working day a tip is recorded in. Time clock keeps a working day wholly on the day it began, also when it runs
past midnight (a bar closing at two), so a tip recorded then goes into that day's split. Time clock is no requirement
of Tips: it is asked by name, and without it a tip is of the day it is recorded on."""

import datetime as dt
from typing import Any
from uuid import UUID

from live.context import OperationContext, system_context

from apps.tip.queries.days import business_today
from apps.tip.queries.policy import SHIFTS
from base.operations import answer_if_on

#: A working day still running: Time clock's «open» leaves out a forgotten one, waiting for review.
RUNNING = "open"


def _running(platform: OperationContext, since: dt.date, **more) -> Any:
    asked = {"status": RUNNING, "date_from": since, "limit": 1, **more}
    return answer_if_on(platform, SHIFTS, asked)


def shift_day(ctx: OperationContext, member_id: UUID | None) -> dt.date | None:
    """The business day of the working day a tip recorded now goes with: its person's, running now, or, when that
    person has none running, the day before while one of the team's begun then still runs. ``None``: no working day,
    so the tip is of the day it is recorded on."""
    yesterday = business_today() - dt.timedelta(days=1)
    platform = system_context(ctx.scope)
    own = _running(platform, yesterday, member_id=member_id) if member_id is not None else None
    if own is not None and own.rows:
        return own.rows[0].work_date
    team = _running(platform, yesterday, date_to=yesterday)
    return yesterday if team is not None and team.rows else None
