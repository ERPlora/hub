"""A ticket by hand sent again by the same attempt (KITCHEN-F23): the answer of the first was lost on its way, and the
retry gets the ticket the first made instead of sending the same dishes to the kitchen twice."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict, NotFound

from apps.kitchen.models.tickets import Ticket
from apps.kitchen.queries.tickets import TICKET_NOT_FOUND
from base.attempt_key import AttemptIn
from base.attempts import done_before

TICKET_REUSED = _(
    "Ticket %(number)s was already created, as it was before your latest changes. Find it in Tickets: creating it again "
    "sends another one to the kitchen."
)


def ticket_before(data: AttemptIn) -> Ticket | None:
    """The ticket this very attempt made. Asked with the settings locked (``begin``), so that the same attempt sent at
    the same time has finished."""

    def reused(ticket: Ticket) -> Conflict:
        return Conflict(str(TICKET_REUSED) % {"number": ticket.number}, code="kitchen.attempt_key_reused")

    ticket = done_before(data, lambda key: Ticket.objects.filter(attempt_key=key).first(), reused)
    if ticket is not None and ticket.is_deleted:  # deleted since: it is not made a second time
        raise NotFound(str(TICKET_NOT_FOUND), code="kitchen.ticket_not_found")
    return ticket
