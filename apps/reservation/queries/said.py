"""What a write of Reservations takes by the words a person said, found as that write finds it (BASE-F97): the
reservation a change or a cancellation takes, on the guest's behalf only hers, and the table a booking or a change
takes. The assistant's card names what each one finds, and the write checks it with the same read before its card:
words several records fit, or none, draw no card and the model asks which one. No tool and no route: each read takes
its data by the names its writes give them."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.reservation.queries.reservations import find_reservation, reservation_label
from apps.reservation.schemas.said import BookedTableIn, BookedTableOut, FoundReservationOut, HerReservationIn
from apps.table.models import Table
from apps.table.queries.lookups import find_table
from apps.table.queries.said import found_table

NO_TABLE = {"id": None, "label": "", "zone_name": None}


def choose_table(table_id, said: str | None, zone: str | None) -> Table | None:
    """The table a booking or a change takes: by its id, else by its number and zone; none said, none."""
    if table_id is None and not said:
        return None
    return find_table(table_id, said, zone)


@operation(
    "reservation.reservation.find",
    kind="query",
    permission="reservation.view_reservation",
    input=HerReservationIn,
    output=FoundReservationOut,
    ai=INTERNAL,
)
def find_said_reservation(ctx: OperationContext, data: HerReservationIn) -> dict:
    """The reservation a change or a cancellation takes."""
    found = find_reservation(ctx, data)
    return {"id": found.pk, "label": reservation_label(ctx, found)}


@operation(
    "reservation.reservation.table",
    kind="query",
    permission="reservation.view_reservation",
    input=BookedTableIn,
    output=BookedTableOut,
    ai=INTERNAL,
)
def find_booked_table(ctx: OperationContext, data: BookedTableIn) -> dict:
    """The table a booking or a change takes; a zone alone takes none."""
    table = choose_table(data.table_id, data.table, data.zone)
    return NO_TABLE if table is None else found_table(table)
