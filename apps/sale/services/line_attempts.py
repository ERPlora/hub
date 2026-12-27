"""A line a sheet of the till adds to a check again by the same attempt (a menu, a dish with its options, an open price
or a service at the amount typed): the answer of the first was lost on its way, and the retry answers the check with
the line the first added instead of adding it twice."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.sale.models.orders import OrderLine
from base.attempt_key import AttemptIn
from base.attempts import attempt_of, done_before

LINE_REUSED = _(
    "%(name)s was already added to the check, as it was before your latest changes: adding it again adds another one."
)


def line_before(data: AttemptIn) -> OrderLine | None:
    """Asked with the check locked, so that the same attempt sent at the same time has finished."""

    def reused(line: OrderLine) -> Conflict:
        return Conflict(str(LINE_REUSED) % {"name": line.name}, code="sale.attempt_key_reused")

    return done_before(data, lambda key: OrderLine.objects.filter(attempt_key=key).first(), reused)


def keep_attempt(line: OrderLine, data: AttemptIn) -> None:
    """The line remembers the attempt that adds it."""
    for field, value in attempt_of(data).items():
        setattr(line, field, value)
