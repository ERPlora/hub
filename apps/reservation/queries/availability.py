"""How a service day looks (its figures, its blocks, its hours and its slots), and the free tables of a day, a time and a
party."""

import datetime as dt

from django.db.models import Count, Q, Sum
from live.context import OperationContext
from live.operations import operation

from apps.reservation.queries.business import business_now, current_settings, wall_clock, window_of
from apps.reservation.queries.gate import blocks_of, booked_windows, counted, hours_of, slots_of
from apps.reservation.queries.reads import blocked_out
from apps.reservation.schemas.availability import DayIn, DayOut, FreeTablesOut, TablesIn
from apps.table.models import Table
from apps.table.queries import floor
from apps.table.queries.said_number import finds_table
from apps.table.queries.tables import natural_key
from base.business import zone_name


@operation(
    "reservation.availability.day",
    kind="query",
    permission="reservation.view_reservation",
    input=DayIn,
    output=DayOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "how many covers are booked today?",
                "how does Saturday night look for bookings?",
                "is there still room to book on Sunday?",
            ),
            "es": (
                "¿cuántos cubiertos tenemos reservados hoy?",
                "¿cómo vamos de reservas el sábado por la noche?",
                "¿queda hueco para reservar el domingo?",
            ),
        },
        "description": "How a service day looks (today if no date): its covers and reservations, whether it is blocked, "
        "the business's opening hours, and each slot with its reservations, guests, maximum and what is left (full or "
        "not, inside the opening hours or not). Counts exactly what booking checks."
    },
)
def day_availability(ctx: OperationContext, params: DayIn) -> dict:
    """How a service day of the reservation book looks (today if no date): its covers and reservations, and what is
    left in each slot. It says whether the day is blocked, the business's opening hours and, of each slot, its
    reservations, its guests, its maximum and whether it is full or outside the opening hours. It counts exactly
    what booking checks. No slots means that no reservations are taken that day. Times are the business's wall
    clock. For which tables are free, use reservation.availability.tables."""
    today = business_now().date()
    day = params.date or today
    blocks = blocks_of(day)
    hours = hours_of(ctx, day)
    slots = slots_of(day)
    totals = counted(day).aggregate(reservations=Count("id"), covers=Sum("party_size"))
    return {
        "date": day,
        "today": today,
        "timezone": zone_name(),
        "closed": any(block.is_full_day for block in blocks),
        "blocks": [blocked_out(block) for block in blocks],
        "hours_restricted": hours.restricted,
        # A night past midnight belongs to the day it opens: the eve's tail still counts for booking.
        "spans": [{"start": start, "end": end} for start, end in hours.spans if start.date() == day],
        "slots": [
            {
                "id": slot.id,
                "start_time": slot.start,
                "end_time": slot.end,
                "max_reservations": slot.max_reservations,
                "max_covers": slot.max_covers,
                "reserved": slot.reserved,
                "covers": slot.covers,
                "available": slot.available,
                "full": slot.full,
                "in_hours": hours.open_at(dt.datetime.combine(day, slot.start)),
            }
            for slot in slots
        ],
        "reservations": totals["reservations"] or 0,
        "covers": totals["covers"] or 0,
    }


@operation(
    "reservation.availability.tables",
    kind="query",
    permission="reservation.view_reservation",
    input=TablesIn,
    output=FreeTablesOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "where can I seat a party of four on Friday at 9 pm?",
                "what is still free for a booking of six tomorrow at 21:00?",
            ),
            "es": (
                "¿qué mesa le doy a una reserva de cuatro el viernes a las 21:00?",
                "¿tengo la mesa 5 libre para reservar mañana a las 21:00?",
            ),
        },
        "description": "The tables in service for a day, time and party: whether each one is free then (no live "
        "reservation overlaps the stay) and whether the party fits its seats; free and fitting first. Use it to pick "
        "the table of a reservation («is table 5 free tomorrow at 21?»)."
    },
)
def free_tables(ctx: OperationContext, params: TablesIn) -> dict:
    """The tables for a day, a time and a party: whether each one is free then and whether the party fits its seats,
    free and fitting first. A table is free when no pending, confirmed or seated reservation overlaps the stay; who
    sits there now without a reservation does not count. Whether the book takes the reservation at all (a blocked
    day, a full slot) is in reservation.availability.day."""
    minutes = params.duration_minutes or current_settings().default_duration_minutes
    window = window_of(params.date, params.time, minutes)
    exclude = (params.exclude_id,) if params.exclude_id else ()
    tables = Table.objects.filter(
        is_deleted=False, is_active=True, blocked=False
    ).select_related("zone")
    tables = tables.filter(
        Q(zone__isnull=True) | Q(zone__is_active=True, zone__is_deleted=False)
    )
    if params.search:
        tables = tables.filter(finds_table(params.search, "number", "name", "zone__name"))
    out = []
    for table in tables.order_by(natural_key("number"), "id"):
        clash = booked_windows(table.pk, window, exclude)
        fits = params.party_size is None or table.capacity >= params.party_size
        out.append(
            {
                "id": table.pk,
                "number": table.number,
                "label": floor.table_label(table),
                "zone_name": table.zone.name if table.zone_id else "",
                "capacity": table.capacity,
                "fits": fits,
                "free": not clash,
                "taken_from": wall_clock(clash[0][1].start).time() if clash else None,
                "taken_until": wall_clock(clash[0][1].end).time() if clash else None,
            }
        )
    out.sort(key=lambda row: (not row["free"], not row["fits"]))
    return {"rows": out}
