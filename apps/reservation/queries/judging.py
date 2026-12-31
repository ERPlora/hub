"""The book's gate (engine.py) asked for each write that books: a booking, a change and a waitlist entry that becomes a
reservation, and its refusals as the form, the API and the assistant read them.

The write asks it under the lock of the book (``services.gate.lock_book``), and its check before the assistant's card
(``checks``) asks the same: what the write would refuse is known before the person says yes.
"""

import datetime as dt
from dataclasses import dataclass, replace
from typing import Any

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy
from live.context import OperationContext
from live.errors import Conflict

from apps.reservation import engine
from apps.reservation.models import Reservation, Settings, WaitlistEntry
from apps.reservation.queries.business import business_now, rules_of
from apps.reservation.queries.gate import S, blocks_of, engine_blocks, hours_of, slots_of, table_facts
from apps.reservation.queries.guests import typed_phone
from apps.reservation.queries.said import choose_table
from apps.reservation.schemas.reservations import ReservationIn, ReservationPatchIn
from apps.table.models import Table
from base.business import business_zone, time_text

#: The gate's refusals, by code: their message and the field of the form they belong to.
REFUSALS = {
    "phone_required": (
        _("This business requires a phone number for every reservation."),
        "guest_phone",
    ),
    "email_required": (
        _("This business requires an email address for every reservation."),
        "guest_email",
    ),
    "party_size_exceeded": (
        ngettext_lazy(
            "That party size is outside the limits of this business (%(min)s–%(max)s guest).",
            "That party size is outside the limits of this business (%(min)s–%(max)s guests).",
            "max",
        ),
        "party_size",
    ),
    "in_past": (_("That time has already passed."), "time"),
    "too_soon": (
        _("Reservations have to be made at least %(hours)s h in advance."),
        "time",
    ),
    "too_far": (
        ngettext_lazy(
            "Reservations are taken up to %(days)s day ahead.", "Reservations are taken up to %(days)s days ahead.", "days"
        ),
        "date",
    ),
    "date_blocked": (
        _("That date is blocked (holiday or closure): no reservations are taken then."),
        "date",
    ),
    "outside_schedule": (_("The business is closed at that time."), "time"),
    "no_service_day": (
        _("There is no service at that time: no time slot covers it."),
        "time",
    ),
    "no_capacity": (_("That time slot is fully booked for that date."), "time"),
    "table_unavailable": (
        _("Table %(table)s cannot be booked: it is blocked or out of service."),
        "table_id",
    ),
    "table_taken": (
        _("Table %(table)s already has a reservation from %(start)s to %(end)s."),
        "table_id",
    ),
}
OVERBOOK_HINT = _("Send overbook as true to book this full slot anyway.")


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
#: What a change may send, and what of it the gate judges again.
SLOT_FIELDS = ("date", "time", "party_size", "duration_minutes")
CONTACT_FIELDS = ("guest_name", "guest_phone", "guest_email")
ENTRY_CONVERTED = _("This entry was already converted into a reservation.")


def refuse(refusal: engine.Refusal) -> Conflict:
    """The refusal as the 409 the form, the API and the assistant read: its message on its field and, when
    the staff may book it anyway (a full slot), the input that does it (`overbook`)."""
    message, field = REFUSALS[refusal.code]
    params = {
        key: time_text(value) if isinstance(value, dt.time) else value
        for key, value in refusal.params.items()
        if key != "overbook"
    }
    # Formatted before ``str()``: a refusal with a count picks its singular or its plural from ``params``.
    text = str(message % params) if params else str(message)
    fields = {field: text}
    if refusal.params.get("overbook"):
        fields["overbook"] = str(OVERBOOK_HINT)
    return Conflict(text, code=f"reservation.{refusal.code}", fields=fields)


def judge(
    ctx: OperationContext,
    settings: Settings,
    request: engine.Request,
    table: Table | None,
    exclude: tuple = (),
) -> None:
    """Raises the first reason that refuses ``request`` (engine.verdict), with what the gate reads: in the
    business's zone, so that what lasts counts real time."""
    request = replace(request, zone=business_zone())
    window = request.window
    verdict = engine.verdict(
        request,
        rules=rules_of(settings),
        now=business_now(),
        blocks=engine_blocks(blocks_of(request.date)),
        hours=hours_of(ctx, request.date),
        slots=slots_of(request.date, exclude),
        table=table_facts(table, window, exclude) if table is not None else None,
    )
    if verdict is not None:
        raise refuse(verdict)


def judge_booking(
    ctx: OperationContext, settings: Settings, data: ReservationIn, contact: tuple[str, str], table: Table | None
) -> None:
    """Whether the booking ``data`` asks for can be taken at ``table``, with the guest's ``contact``: phone and email."""
    phone, email = contact
    request = engine.Request(
        date=data.date,
        time=data.time,
        party_size=data.party_size,
        duration_minutes=data.duration_minutes or settings.default_duration_minutes,
        source=data.source,
        check_contact=True,
        overbook=data.overbook,
        phone=phone,
        email=email,
    )
    judge(ctx, settings, request, table)


def judge_conversion(ctx: OperationContext, settings: Settings, entry: WaitlistEntry, *, overbook: bool) -> None:
    """Whether the waitlist ``entry`` can become a reservation."""
    if entry.reservation_id is not None:
        raise Conflict(str(ENTRY_CONVERTED), code="reservation.waitlist_converted")
    request = engine.Request(
        date=entry.date,
        time=entry.preferred_time,
        party_size=entry.party_size,
        duration_minutes=settings.default_duration_minutes,
        kind="waitlist",
        overbook=overbook,
    )
    judge(ctx, settings, request, None)


@dataclass(frozen=True)
class Change:
    """What a change of a reservation really changes: its data, by their names, and the table it is left with."""

    fields: dict[str, Any]
    table: Table | None
    table_changed: bool


def judged_change(
    ctx: OperationContext, settings: Settings, data: ReservationPatchIn, reservation: Reservation
) -> Change:
    """What ``data`` changes of ``reservation``, once it may be changed so."""
    if data.on_behalf_of is not None and any(getattr(data, field) not in (None, False) for field in STAFF_ONLY_FIELDS):
        raise Conflict(str(STAFF_ONLY), code="reservation.staff_only_field")
    fields = _changed_fields(ctx, data, reservation)
    table = _changed_table(data, reservation)
    change = Change(fields, table, (table.pk if table else None) != reservation.table_id)
    if reservation.status not in (S.PENDING, S.CONFIRMED) and (set(fields) - NOTES_ONLY or change.table_changed):
        raise Conflict(str(NOT_EDITABLE), code="reservation.not_editable")
    if set(fields) & set(SLOT_FIELDS) or change.table_changed:
        slot = {field: fields.get(field, getattr(reservation, field)) for field in SLOT_FIELDS}
        request = engine.Request(
            **slot,
            source=judged_as(reservation, data),
            check_when=bool({"date", "time"} & set(fields)),
            overbook=data.overbook,
        )
        judge(ctx, settings, request, table, exclude=(reservation.pk,))
    return change


def _changed_fields(ctx: OperationContext, data: ReservationPatchIn, reservation: Reservation) -> dict[str, Any]:
    sent = {
        field: getattr(data, field)
        for field in (*SLOT_FIELDS, *CONTACT_FIELDS, "notes", "internal_notes")
        if field in data.model_fields_set and getattr(data, field) is not None
    }
    if "guest_phone" in sent:
        # First, as in booking (RESERVATION-F06): a phone that is not a number is said before the table or the
        # gate; and before the comparison, so the same number typed another way is no change.
        sent["guest_phone"] = typed_phone(ctx, sent["guest_phone"])
    return {field: value for field, value in sent.items() if getattr(reservation, field) != value}


def _changed_table(data: ReservationPatchIn, reservation: Reservation) -> Table | None:
    if data.no_table:
        return None
    if data.table_id is not None or data.table:
        return choose_table(data.table_id, data.table, data.zone)
    return reservation.table


def judged_as(reservation: Reservation, data: ReservationPatchIn) -> str:
    """Whose rules judge a change (duda 8): the staff's, whatever the booking's origin; on the guest's behalf,
    those of a guest who books herself."""
    if data.on_behalf_of is None:
        return Reservation.Source.PHONE
    return reservation.source if reservation.source in engine.GUEST_SOURCES else Reservation.Source.WHATSAPP
