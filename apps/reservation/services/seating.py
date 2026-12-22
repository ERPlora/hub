"""Seating a reservation's party at its table (RESERVATION-F11): Tables opens the table's session, and its check opens
in Sales.
"""

from uuid import UUID

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict

from apps.customer.models import Customer
from apps.reservation import engine
from apps.reservation.models import Reservation
from apps.reservation.queries.business import starts_at
from apps.reservation.queries.gate import in_service
from apps.reservation.services.gate import refuse
from apps.reservation.services.other_apps import call_app
from apps.reservation.services.writes import S
from apps.table.models import Hold, SessionMove, Table, TableSession
from apps.table.queries import floor
from apps.table.queries.tables import seatable

TABLE_NOT_FREE = _(
    "Table %(table)s is taken right now: free it, or move the reservation to another table before seating it."
)


def _tables_sat_at(session: TableSession) -> tuple[set[UUID], TableSession]:
    """The tables the party of ``session`` has sat at, following its transfers, and the check it has now."""
    sat, last = [session.pk], session
    while (moved := TableSession.objects.filter(transferred_from=last).first()) is not None:
        sat.append(moved.pk)
        last = moved
    return set(SessionMove.objects.filter(session__in=sat).values_list("table_id", flat=True)), last


def _first_expected(holds: list[Hold]) -> Hold | None:
    """Of the holds one check spent, the earliest whose party may be the one that sat: set aside by hand, or for a
    reservation still waiting to be seated."""
    refs = [hold.source_ref for hold in holds if hold.source == Hold.Source.RESERVATION]
    waiting = {
        str(pk)
        for pk in Reservation.objects.filter(
            pk__in=refs, status__in=(S.PENDING, S.CONFIRMED), is_deleted=False
        ).values_list("pk", flat=True)
    }
    return next((hold for hold in holds if hold.source != Hold.Source.RESERVATION or hold.source_ref in waiting), None)


def already_seated(reservation: Reservation) -> UUID | None:
    """The check the reservation's party was seated with from the floor plan (TABLE-F28), open or not any more;
    ``None`` when it has not sat down.

    The floor plan does not say whose party sits: it spends every hold that painted the table, so a spent hold alone
    does not prove it was this one. The check is another party's when another reservation was marked with it, or when
    this one was moved since to a table that party never sat at. While the party is still at the reservation's table,
    the person seating it sees them there. Once it is not, the party was the earliest expected, as the check took its
    guests and customer, and a reservation put off since then is still to come.
    """
    spent = Hold.objects.filter(status=Hold.Status.CONSUMED, spent_by__isnull=False)
    mine = spent.filter(source=Hold.Source.RESERVATION, source_ref=str(reservation.pk)).select_related("spent_by").first()
    if mine is None:
        return None
    check = mine.spent_by
    # Locked: two reservations that share the check are marked in turn, and only the first one gets it.
    holds = list(spent.filter(spent_by=check).select_for_update().order_by("held_from", "id"))
    if Reservation.objects.filter(table_session_id=check.pk, is_deleted=False).exclude(pk=reservation.pk).exists():
        return None
    tables, last = _tables_sat_at(check)
    if reservation.table_id not in tables:
        return None
    if floor.live_sessions().filter(pk=last.pk, table_id=reservation.table_id).exists():
        return check.pk
    put_off = mine.held_from != starts_at(reservation.date, reservation.time)
    return None if put_off or _first_expected(holds) != mine else check.pk


def check_is_open(reservation: Reservation) -> bool:
    """Whether the check the reservation was seated with is open at its table right now."""
    return (
        reservation.table_session_id is not None
        and floor.live_sessions().filter(pk=reservation.table_session_id, table_id=reservation.table_id).exists()
    )


def seat_at_table(ctx: OperationContext, reservation: Reservation) -> UUID:
    """Seats the party at its table in Tables (its check opens in Sales); the id of the table's check.

    One gesture seats the reservation and the table. A party already seated from the floor plan keeps the check it
    had, and no other opens. Otherwise a table out of service is refused, and so is one that is taken, to be freed or
    the reservation moved. Seating from here names the reservation, so Tables spends its hold alone.
    """
    if (check_id := already_seated(reservation)) is not None:
        return check_id
    table = Table.objects.select_related("zone").get(pk=reservation.table_id)
    if not in_service(table):
        raise refuse(engine.Refusal("table_unavailable", {"table": floor.table_label(table)}))
    if not seatable(table, timezone.now()):
        text = str(TABLE_NOT_FREE) % {"table": floor.table_label(table)}
        raise Conflict(text, code="reservation.table_not_free")
    seat = {
        "table_id": str(table.pk),
        "guests_count": reservation.party_size,
        "reservation_id": str(reservation.pk),
    }
    if reservation.customer_id and Customer.objects.live().filter(pk=reservation.customer_id).exists():
        seat["customer_id"] = str(reservation.customer_id)
    session_id = call_app(ctx, "table.session.open", seat).id
    held = Hold.objects.filter(
        source=Hold.Source.RESERVATION, source_ref=str(reservation.pk), status=Hold.Status.HELD
    )
    if held.exists():
        # Seated before its hold's window (more than an hour early): it would paint the table later.
        call_app(ctx, "table.hold.release", {"source": "reservation", "source_ref": str(reservation.pk)})
    return session_id
