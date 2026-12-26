"""A reservation or a waitlist entry sent again by the same attempt (RESERVATION-F06, F14): the answer of the first was
lost on its way, and the retry gets what the first made instead of booking the guest twice. One deleted since is not
made a second time."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict, NotFound

from apps.reservation.models import Reservation, WaitlistEntry
from apps.reservation.queries.reservations import RESERVATION_NOT_FOUND
from apps.reservation.queries.waitlist import ENTRY_NOT_FOUND
from base.attempt_key import AttemptIn
from base.attempts import done_before

RESERVATION_REUSED = _(
    "The reservation for %(name)s was already made, as it was before your latest changes. Find it in Reservations: "
    "booking again makes another one."
)
ENTRY_REUSED = _(
    "%(name)s was already added to the waitlist, as they were before your latest changes. Find them in the Waitlist: "
    "adding them again puts them on it twice."
)


def reservation_before(data: AttemptIn) -> Reservation | None:
    """The reservation this very attempt made. Asked with the book locked (``lock_book``), so that the same attempt sent
    at the same time has finished."""

    def reused(reservation: Reservation) -> Conflict:
        return Conflict(str(RESERVATION_REUSED) % {"name": reservation.guest_name}, code="reservation.attempt_key_reused")

    reservation = done_before(data, lambda key: Reservation.objects.filter(attempt_key=key).first(), reused)
    if reservation is not None and reservation.is_deleted:
        raise NotFound(str(RESERVATION_NOT_FOUND), code="reservation.reservation_not_found")
    return reservation


def entry_before(data: AttemptIn) -> WaitlistEntry | None:
    """The waitlist entry this very attempt made."""

    def reused(entry: WaitlistEntry) -> Conflict:
        return Conflict(str(ENTRY_REUSED) % {"name": entry.guest_name}, code="reservation.attempt_key_reused")

    entry = done_before(data, lambda key: WaitlistEntry.objects.filter(attempt_key=key).first(), reused)
    if entry is not None and entry.is_deleted:
        raise NotFound(str(ENTRY_NOT_FOUND), code="reservation.entry_not_found")
    return entry
