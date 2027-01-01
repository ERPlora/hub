"""Taking and changing a reservation (RESERVATION-F06, F08), and the reservation an input names."""

from typing import Any

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.assistant import label
from live.operations import get, operation
from live.outbox import record_event
from pydantic import ValidationError

from apps.reservation import engine, events
from apps.reservation.models import Reservation
from apps.reservation.queries.guests import card_of_phone, phone_names
from apps.reservation.queries.reservations import find_reservation, reservation_out
from apps.reservation.queries.said import choose_table
from apps.reservation.schemas.reservations import ReservationIn, ReservationOut, ReservationPatchIn, ReservationRefIn
from apps.reservation.services.attempts import reservation_before
from apps.reservation.services.gate import judge, lock_book
from apps.reservation.services.guests import _guest_contact, booking_card, typed_phone
from apps.reservation.services.other_apps import drop_hold, status_changed, sync_hold
from apps.reservation.services.writes import S, _stamp
from base.assistant import card_order
from base.attempts import attempt_of

#: What a reservation may still change once seated, completed, cancelled or not shown.
NOTES_ONLY = {"notes", "internal_notes"}
NOT_EDITABLE = _("This reservation can no longer change: only its notes.")
STAFF_ONLY = _(
    "The table and the restaurant's internal notes are set by the restaurant: they cannot be changed from the "
    "guest's own booking."
)
#: What only the restaurant sets on a booking, never a channel acting for the guest, booking a full slot anyway
#: included.
STAFF_ONLY_FIELDS = ("table_id", "table", "zone", "no_table", "internal_notes", "overbook")
#: The data that say for whom a booking is: the customer card, by its id or as said, else the guest's name.
FOR_WHOM = ("customer_id", "customer", "guest_name")
CREATE = "reservation.reservation.create"


def _loaded(ctx: OperationContext, reservation: Reservation) -> dict:
    """The reservation's row, read again with its table and its waitlist entry, as ``ctx`` reads it."""
    return reservation_out(
        ctx, Reservation.objects.select_related("table__zone").get(pk=reservation.pk)
    )


def said_whom(fields: list[dict]) -> dict | None:
    """The datum of a card that says for whom a booking or a waitlist entry is, in words."""
    return next((field for field in fields if field["name"] in FOR_WHOM and field["kind"] == "text"), None)


def whom_first(fields: list[dict], whom: dict, time: str) -> list[dict]:
    """For whom, the day and ``time`` first, as the book lists them; a guest's name said as well goes after them,
    unless it is the same name."""
    again = [field["name"] for field in fields if field["name"] in FOR_WHOM and field["value"] == whom["value"]]
    return card_order.put_first(fields, (whom["name"], "date", time), dropped=[name for name in again if name != whom["name"]])


def _booking_summary(ctx: OperationContext, arguments: dict, fields: list[dict]) -> list[dict]:
    whom = said_whom(fields)
    if whom is None:
        whom = _whom_by_phone(ctx, arguments)
        if whom is None:
            return fields
        fields = [whom, *fields]
    return whom_first(fields, whom, "time")


def _whom_by_phone(ctx: OperationContext, arguments: dict) -> dict | None:
    """The customer a staff booking that gives only the guest's phone is for, by the name of the card that number is
    on, as the card names a customer chosen; ``None`` when no card says it (the check refuses it before the card)."""
    try:
        data = ReservationIn.model_validate(arguments)
    except ValidationError:
        return None
    card = card_of_phone(ctx, data.guest_phone) if phone_names(data) else None
    if card is None:
        return None
    return {"name": "customer", "label": label(get(CREATE), "customer", None), "kind": "text", "value": card.name}


@operation(
    "reservation.reservation.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="reservation.add_reservation",
    input=ReservationIn,
    output=ReservationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "book a table for 4 tomorrow at 9 pm for Luis",
                "reservation for Marta on Saturday at 2 pm, six people",
            ),
            "es": (
                "reserva mesa para cuatro mañana a las 21:00 a nombre de Luis",
                "apunta una reserva para Marta el sábado a las 14:00, seis personas",
            ),
        },
        "description": "Takes a reservation («a table for 4 tomorrow at 21:00 for Ana, phone 600 111 222, table 5»): "
        "the guest's customer card (by id, name or phone; with only a name and phone, the card with that phone or a new "
        "one; with only a phone, the card with it), the day, time and guests, optionally the table, duration, source and notes. It must pass the book's gate "
        "(guests, time, blocked days, opening hours, a slot with room, a free table); it is born pending, or confirmed "
        "when the book confirms by itself, which holds its table. Somebody already on the waitlist is booked with "
        "reservation.waitlist.convert, which marks their entry converted.",
        "risk": "normal",
        "check": (
            "reservation.reservation.check", "reservation.reservation.customer", "reservation.reservation.table"
        ),
        "summary": _booking_summary,
    },
)
def create_reservation(ctx: OperationContext, data: ReservationIn) -> dict:
    """Books a table of the restaurant for a guest: who, the day, the time and how many come. The guest is a
    customer card, or a name and a phone. Optionally the table, how long it is kept, the source and notes. Every
    reservation needs the guest's phone unless the restaurant turned that off (require_phone of
    reservation.settings.get), and an email only when it turned that on (require_email); those of the customer card
    count. When neither the request nor the card gives one that is needed, it has to be asked for before booking:
    without it the booking is refused. A guest booking by themselves (source online or whatsapp) is also held to the
    party size, the notice and the days ahead of the settings. The status in the answer says where it stands:
    confirmed when the book confirms by itself (auto_confirm), otherwise pending, still to be confirmed by the
    restaurant. reservation.availability.day gives the slots with room; somebody already on the waitlist is booked
    with reservation.waitlist.convert."""
    typed = typed_phone(ctx, data.guest_phone)
    settings = lock_book()
    if (already := reservation_before(data)) is not None:
        return _loaded(ctx, already)
    card, name, phone, email = _guest_contact(ctx, data, typed)
    table = choose_table(data.table_id, data.table, data.zone)
    minutes = data.duration_minutes or settings.default_duration_minutes
    # The card before the gate: a phone Customers refuses is said first, never after «Book anyway?». A
    # refusal of the gate rolls the new card back with everything else.
    if card is None and phone:
        card = booking_card(ctx, data, name, phone, email)
        phone = card.phone or phone
        # Named by her phone alone: under her card's name (a guest who books herself: her phone, on a new card).
        name = name or card.name
    request = engine.Request(
        date=data.date,
        time=data.time,
        party_size=data.party_size,
        duration_minutes=minutes,
        source=data.source,
        check_contact=True,
        overbook=data.overbook,
        phone=phone,
        email=email,
    )
    judge(ctx, settings, request, table)
    confirmed = settings.auto_confirm
    reservation = Reservation(
        customer=card,
        guest_name=name,
        guest_phone=phone,
        guest_email=email,
        date=data.date,
        time=data.time,
        party_size=data.party_size,
        duration_minutes=minutes,
        table=table,
        source=data.source,
        notes=data.notes,
        internal_notes=data.internal_notes,
        status=S.CONFIRMED if confirmed else S.PENDING,
        confirmed_at=timezone.now() if confirmed else None,
        **attempt_of(data),
    )
    _stamp(reservation, ctx, created=True)
    reservation.save()
    created_event(ctx, reservation)
    if confirmed:
        status_changed(ctx, reservation, None)
        sync_hold(ctx, reservation, S.CONFIRMED)
    return _loaded(ctx, reservation)


def created_event(ctx: OperationContext, reservation: Reservation) -> None:
    record_event(
        ctx,
        events.RESERVATION_CREATED,
        {
            "id": str(reservation.pk),
            "status": reservation.status,
            "table_id": str(reservation.table_id) if reservation.table_id else None,
            "date": reservation.date.isoformat(),
            "time": f"{reservation.time:%H:%M}",
            "party_size": reservation.party_size,
        },
    )


#: What a change may send, and what of it the gate judges again.
SLOT_FIELDS = ("date", "time", "party_size", "duration_minutes")
CONTACT_FIELDS = ("guest_name", "guest_phone", "guest_email")


@operation(
    "reservation.reservation.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="reservation.change_reservation",
    input=ReservationPatchIn,
    output=ReservationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "move Luis's booking to 10 pm",
                "Marta's reservation is now for six",
            ),
            "es": (
                "pasa la reserva de Luis a las 22:00",
                "la reserva de Marta ahora es de seis personas",
            ),
        },
        "description": "Changes a reservation (by id, or by its guest and day): its day, time, guests, duration, table "
        "(or `no_table` to leave it without one), the guest's name, phone or email, or its notes. Only what is sent "
        "changes; the change passes the same gate as booking. A confirmed reservation moves its hold on the floor plan. "
        "Once seated, completed, cancelled or not shown, only its notes change.",
        "risk": "normal",
        "check": ("reservation.reservation.find", "reservation.reservation.new_table"),
    },
)
def update_reservation(ctx: OperationContext, data: ReservationPatchIn) -> dict:  # noqa: C901
    """Changes a reservation: its day, time, guests, duration, table, the guest's name, phone or email, or its
    notes. Only what is sent changes, and the change passes the same checks as booking; no_table leaves it without a
    table. Its status stays as it was. For a channel that acts for the guest, on_behalf_of (a customer card) finds
    only that customer's reservations. Once seated, completed, cancelled or not shown, only its notes change. It
    goes by its id, or by its guest and day."""
    settings = lock_book()
    reservation = _named(ctx, data)
    if data.on_behalf_of is not None and any(
        getattr(data, field) not in (None, False) for field in STAFF_ONLY_FIELDS
    ):
        raise Conflict(str(STAFF_ONLY), code="reservation.staff_only_field")
    sent = data.model_fields_set - {"id", "guest", "day", "zone", "on_behalf_of"}
    changes: dict[str, Any] = {
        field: getattr(data, field)
        for field in (*SLOT_FIELDS, *CONTACT_FIELDS, "notes", "internal_notes")
        if field in sent and getattr(data, field) is not None
    }
    if "guest_phone" in changes:
        # First, as in booking (RESERVATION-F06): a phone that is not a number is said before the table or the
        # gate; and before the comparison, so the same number typed another way is no change.
        changes["guest_phone"] = typed_phone(ctx, changes["guest_phone"])
    old_table = reservation.table
    new_table = old_table
    if data.no_table:
        new_table = None
    elif data.table_id is not None or data.table:
        new_table = choose_table(data.table_id, data.table, data.zone)
    changes = {
        field: value
        for field, value in changes.items()
        if getattr(reservation, field) != value
    }
    table_changed = (new_table.pk if new_table else None) != reservation.table_id
    if reservation.status not in (S.PENDING, S.CONFIRMED) and (
        set(changes) - NOTES_ONLY or table_changed
    ):
        raise Conflict(str(NOT_EDITABLE), code="reservation.not_editable")
    judged = set(changes) & set(SLOT_FIELDS) or table_changed
    for field, value in changes.items():
        setattr(reservation, field, value)
    reservation.table = new_table
    if judged:
        request = engine.Request(
            date=reservation.date,
            time=reservation.time,
            party_size=reservation.party_size,
            duration_minutes=reservation.duration_minutes,
            source=judged_as(reservation, data),
            check_when=bool({"date", "time"} & set(changes)),
            overbook=data.overbook,
        )
        judge(ctx, settings, request, new_table, exclude=(reservation.pk,))
    if not changes and not table_changed:
        return _loaded(ctx, reservation)
    _stamp(reservation, ctx)
    reservation.save()
    told = {
        field: (
            value.isoformat()
            if field == "date"
            else f"{value:%H:%M}"
            if field == "time"
            else value
        )
        for field, value in changes.items()
        if field in (*SLOT_FIELDS, "guest_name")
    }
    if table_changed:
        told["table_id"] = str(new_table.pk) if new_table else None
    record_event(ctx, events.RESERVATION_UPDATED, {"id": str(reservation.pk), **told})
    if reservation.status == S.CONFIRMED and (told or table_changed):
        if new_table is None and old_table is not None:
            drop_hold(ctx, reservation)
        else:
            sync_hold(ctx, reservation, S.CONFIRMED)
    return _loaded(ctx, reservation)


def _named(ctx: OperationContext, data: ReservationRefIn) -> Reservation:
    """The reservation the input names, locked; on the guest's behalf, only hers (``find_reservation``)."""
    return find_reservation(ctx, data, lock=True)


def judged_as(reservation: Reservation, data: ReservationPatchIn) -> str:
    """Whose rules judge a change (duda 8): the staff's, whatever the booking's origin; on the guest's behalf,
    those of a guest who books herself."""
    if data.on_behalf_of is None:
        return Reservation.Source.PHONE
    return reservation.source if reservation.source in engine.GUEST_SOURCES else Reservation.Source.WHATSAPP
