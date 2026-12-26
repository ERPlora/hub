"""The platform's reactions to Customers (RESERVATION-F21, F22), a card merged into another and a customer erased, and
to Tables (RESERVATION-F11), a reservation's party seated from the floor plan."""

from django.utils import timezone
from live.context import OperationContext
from live.operations import operation
from live.models import OutboxEvent
from live.outbox import record_event

from apps.customer.services.writes import lock_customers
from apps.reservation import events
from apps.reservation.models import Reservation, WaitlistEntry
from apps.reservation.queries.reads import SYSTEM
from apps.reservation.schemas.fields import ChangedOut
from apps.reservation.schemas.reactions import CustomerEventIn, MergedIn, SessionOpenedIn
from apps.reservation.services.lifecycle import step
from apps.reservation.services.other_apps import status_changed
from apps.reservation.services.writes import S
from apps.table.models import Hold


@operation(
    "reservation.customer.reassign",
    kind="command",
    permission=SYSTEM,
    input=MergedIn,
    output=ChangedOut,
    ai={
        "description": "Platform reaction to customer.customer.merged: the absorbed card's reservations and waitlist "
        "entries move to the card that stays (the names they were booked with do not change).",
        "risk": "normal",
    },
)
def reassign_customer(ctx: OperationContext, data: MergedIn) -> dict:
    if data.id is None or data.absorbed_id is None or data.id == data.absorbed_id:
        return {"changed": 0}
    # The card that stays before the rows that move to it; one the Hub admin deleted takes nothing.
    if not lock_customers([data.id]):
        return {"changed": 0}
    moved = Reservation.objects.filter(customer_id=data.absorbed_id).update(
        customer_id=data.id
    )
    moved += WaitlistEntry.objects.filter(customer_id=data.absorbed_id).update(
        customer_id=data.id
    )
    if moved:
        record_event(
            ctx,
            events.CUSTOMER_REASSIGNED,
            {"id": str(data.id), "absorbed_id": str(data.absorbed_id)},
        )
    return {"changed": moved}


#: The events of the contract with Tables that carry the guest's name (the hold's label).
NAMED_EVENTS = (events.RESERVATION_STATUS_CHANGED, events.RESERVATION_UPDATED)


def forget_names_announced(customer_id) -> int:
    """Empties the guest's name in the events her reservations announced (`status_changed`, `updated`, the
    payload Tables reads): the outbox keeps them, and her erasure must reach them too. How many changed."""
    ids = [str(pk) for pk in Reservation.objects.filter(customer_id=customer_id).values_list("pk", flat=True)]
    if not ids:
        return 0
    named = OutboxEvent.objects.filter(name__in=NAMED_EVENTS, payload__id__in=ids, payload__has_key="guest_name")
    redacted = []
    for event in named:
        if event.payload.get("guest_name"):
            event.payload = {**event.payload, "guest_name": ""}
            redacted.append(event)
    OutboxEvent.objects.bulk_update(redacted, ["payload"])
    return len(redacted)


@operation(
    "reservation.customer.erase",
    kind="command",
    permission=SYSTEM,
    input=CustomerEventIn,
    output=ChangedOut,
    ai={
        "description": "Platform reaction to customer.customer.erased: the customer's name, phone, email, notes and "
        "cancellation reasons are emptied in her reservations and waitlist entries (deleted ones too); the bookings "
        "themselves stay.",
        "risk": "normal",
    },
)
def erase_customer(ctx: OperationContext, data: CustomerEventIn) -> dict:
    if data.id is None:
        return {"changed": 0}
    changed = forget_names_announced(data.id)
    changed += (
        Reservation.objects.filter(customer_id=data.id)
        .exclude(
            guest_name="",
            guest_phone="",
            guest_email="",
            notes="",
            internal_notes="",
            cancellation_reason="",
        )
        .update(
            guest_name="",
            guest_phone="",
            guest_email="",
            notes="",
            internal_notes="",
            cancellation_reason="",
            updated_at=timezone.now(),
        )
    )
    changed += (
        WaitlistEntry.objects.filter(customer_id=data.id)
        .exclude(guest_name="", guest_phone="", guest_email="", notes="")
        .update(
            guest_name="",
            guest_phone="",
            guest_email="",
            notes="",
            updated_at=timezone.now(),
        )
    )
    if changed:
        record_event(ctx, events.CUSTOMER_ERASED, {"id": str(data.id)})
    return {"changed": changed}


@operation(
    "reservation.reservation.mark_seated",
    kind="command",
    permission=SYSTEM,
    input=SessionOpenedIn,
    output=ChangedOut,
    ai={
        "description": "Platform reaction to table.session.opened, .transferred and .restored: the reservation whose party "
        "the floor plan seated is marked Seated with the table's check, once (one seated from the book already is).",
        "risk": "normal",
    },
)
def mark_seated(ctx: OperationContext, data: SessionOpenedIn) -> dict:
    if data.id is None or data.reservation_id is None:
        return {"changed": 0}
    # Only a check that spent the reservation's own hold is its party's: named elsewhere, Tables spent nothing.
    spent = Hold.objects.filter(source=Hold.Source.RESERVATION, source_ref=str(data.reservation_id), spent_by_id=data.id)
    waiting = Reservation.objects.select_for_update().filter(
        pk=data.reservation_id, status__in=(S.PENDING, S.CONFIRMED), is_deleted=False
    )
    reservation = waiting.first() if spent.exists() else None
    if reservation is None:
        return {"changed": 0}
    previous = step(ctx, reservation, S.SEATED)
    reservation.table_session_id = data.id
    reservation.save()
    status_changed(ctx, reservation, previous)
    return {"changed": 1}
