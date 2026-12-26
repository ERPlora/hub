"""A menu added to a check again by the same attempt (SALE-F12): the answer of the first was lost on its way, and the
retry answers the check with the line the first added instead of adding the menu twice."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.sale.models.orders import OrderLine
from base.attempt_key import AttemptIn
from base.attempts import attempt_of, done_before

MENU_REUSED = _(
    "%(name)s was already added to the check, as it was before your latest changes: adding it again adds another one."
)


def line_before(data: AttemptIn) -> OrderLine | None:
    """Asked with the check locked, so that the same attempt sent at the same time has finished."""

    def reused(line: OrderLine) -> Conflict:
        return Conflict(str(MENU_REUSED) % {"name": line.name}, code="sale.attempt_key_reused")

    return done_before(data, lambda key: OrderLine.objects.filter(attempt_key=key).first(), reused)


def keep_attempt(line: OrderLine, data: AttemptIn) -> None:
    """The line remembers the attempt that adds it."""
    for field, value in attempt_of(data).items():
        setattr(line, field, value)
