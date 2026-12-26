"""The platform's reactions to other apps (events.py): a sale charged or voided, a check released, a customer merged or
erased and a professional who leaves.
"""

from dataclasses import replace
from uuid import UUID

from django.contrib.auth import get_user_model
from django.db.models import Q
from django.utils import timezone
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.models import OutboxEvent
from live.outbox import record_event

from apps.appointment import events
from apps.appointment.models.appointments import Appointment, History
from apps.appointment.models.series import Recurring
from apps.appointment.queries.business import now
from apps.appointment.queries.owed import SALES_OF_APPOINTMENT, owed_lines
from apps.appointment.queries.reads import BUSY, MOVABLE
from apps.appointment.schemas.reactions import (
    CustomerEventIn,
    MemberEventIn,
    MergedIn,
    OrderMergedIn,
    OrderVoidedIn,
    ReactionOut,
    SaleFromAppointmentIn,
    SaleVoidedIn,
)
from apps.appointment.services.writes import (
    CANNOT,
    SYSTEM,
    A,
    S,
    _event,
    _history,
    lock_appointments,
    lock_series,
)
from apps.customer.services.writes import lock_customers
from base.operations import answer_if_on
from base.services.announced import forget_announced


def _done_by(ctx: OperationContext, actor: str) -> OperationContext:
    """The reaction's context, naming in the history whoever did at the till what it answers as every other line names
    them: a person by their account; anyone else (an API key, the platform) as the outbox keeps them."""
    if not actor:
        return ctx
    users = get_user_model()
    person = users.objects.filter(**{users.USERNAME_FIELD: actor}).first()
    return replace(ctx, actor=person or actor)


def _till_charges(ctx: OperationContext, appointment: Appointment):
    """What Sales has charged of ``appointment``; ``None`` once Sales is off, when only its event says it."""
    return answer_if_on(ctx, SALES_OF_APPOINTMENT, {"appointment_id": str(appointment.id)})


@operation(
    "appointment.appointment.mark_charged",
    kind="command",
    permission=SYSTEM,
    input=SaleFromAppointmentIn,
    output=ReactionOut,
    ai={
        "description": "Platform reaction to sale.sale.created_from_appointment and sale.order.completed: once nothing is "
        "left to charge on its check, the appointment is charged with its last sale and completed.",
        "risk": "normal",
    },
)
def mark_charged(ctx: OperationContext, data: SaleFromAppointmentIn) -> dict:
    by = _done_by(ctx, data.actor)
    named = {data.appointment_id, *data.appointment_ids} - {None}  # nobody, on the check of no appointment
    found = {row.id: row for row in Appointment.objects.select_for_update().filter(pk__in=named).order_by("id")}
    return {"changed": sum(_told_of(ctx, by, found.get(id), data.sale_id) for id in sorted(named))}


def _told_of(ctx: OperationContext, by: OperationContext, appointment: Appointment | None, sale_id: UUID | None) -> int:
    if (
        appointment is None
        or appointment.deleted_at is not None
        or appointment.status in (S.CANCELLED, S.NO_SHOW)
    ):
        if sale_id is None:
            return 0  # its check closed: it charged nothing of it, and another appointment of that check may be waiting
        raise Conflict(str(CANNOT["charge"]), code="appointment.cannot_charge")
    if appointment.sale_id:
        return 0  # told again, or one more sale of an appointment already charged
    return _settled(ctx, by, appointment, sale_id)


def _settled(ctx: OperationContext, by: OperationContext, appointment: Appointment, told: UUID | None) -> int:
    """``appointment`` after a charge or the close of its check, by what the till says of it now (``told``: the sale the
    event names, all there is to go by once Sales is off)."""
    charges = _till_charges(ctx, appointment)
    if charges is None:
        return _charged_whole(ctx, by, appointment, told) if told else 0
    if charges.open_order_id:
        return _goes_on(ctx, appointment, charges.open_order_id)  # something is left, on its check or on the one it went to
    if not owed_lines(appointment, charges):
        return _charged_whole(ctx, by, appointment, charges.sale_id)
    if not charges.is_settled:
        return _goes_on(ctx, appointment, None)  # what was left was voided: «Charge» opens another check with it
    return _settled_with_a_part_voided(ctx, by, appointment)


def _goes_on(ctx: OperationContext, appointment: Appointment, order_id: UUID | None) -> int:
    """``appointment``, not charged yet, has its check in ``order_id``: none, once nothing of it is left on one."""
    before = appointment.order_id
    if before == order_id:
        return 0
    appointment.order_id = order_id
    appointment.save(update_fields=["order_id", "updated_at"])
    if order_id is None:
        _event(ctx, events.APPOINTMENT_CHECK_CLOSED, appointment, order_id=str(before))
    return 1


def _charged_whole(ctx: OperationContext, by: OperationContext, appointment: Appointment, sale_id: UUID) -> int:
    appointment.sale_id = sale_id
    appointment.charged_at = timezone.now()
    _history(by, appointment, A.CHARGED, new={"sale_id": str(sale_id)})
    _event(ctx, events.APPOINTMENT_CHARGED, appointment, sale_id=str(sale_id))
    _complete(ctx, by, appointment)
    appointment.save()
    return 1


def _settled_with_a_part_voided(ctx: OperationContext, by: OperationContext, appointment: Appointment) -> int:
    """Its check was charged to its last line, but another part of it had been voided: the visit is over and that part is
    left to charge, on a new check."""
    order_id = appointment.order_id
    if order_id is None and appointment.status not in BUSY:
        return 0
    appointment.order_id = None
    _event(ctx, events.APPOINTMENT_CHECK_CLOSED, appointment, order_id=str(order_id) if order_id else None)
    _complete(ctx, by, appointment)
    appointment.save()
    return 1


def _complete(ctx: OperationContext, by: OperationContext, appointment: Appointment) -> None:
    """What the till charges is done: an appointment not completed yet is (the caller saves it)."""
    if appointment.status not in BUSY:
        return
    appointment.status = S.COMPLETED
    _history(by, appointment, A.COMPLETED)
    _event(ctx, events.APPOINTMENT_COMPLETED, appointment)


@operation(
    "appointment.appointment.unmark_charged",
    kind="command",
    permission=SYSTEM,
    input=SaleVoidedIn,
    output=ReactionOut,
    ai={
        "description": "Platform reaction to sale.sale.voided: its appointment is no longer charged when a service of it "
        "is left without a sale.",
        "risk": "normal",
    },
)
def unmark_charged(ctx: OperationContext, data: SaleVoidedIn) -> dict:
    by = _done_by(ctx, data.actor)
    # Any of its sales may be the voided one.
    charged = Appointment.objects.select_for_update().filter(
        Q(sale_id=data.sale_id) | Q(pk__in={data.appointment_id, *data.appointment_ids} - {None}), sale_id__isnull=False
    )
    return {"changed": sum(_voided_in(ctx, by, appointment, data.sale_id) for appointment in charged.order_by("id"))}


def _voided_in(ctx: OperationContext, by: OperationContext, appointment: Appointment, sale_id: UUID) -> int:
    """Whether the voided ``sale_id`` changes ``appointment``, charged until now."""
    charges = _till_charges(ctx, appointment)
    if charges is not None and not owed_lines(appointment, charges):
        # Every service is still paid (the voided sale had only products, or the part was charged again).
        if appointment.sale_id == charges.sale_id:
            return 0
        appointment.sale_id = charges.sale_id
        appointment.save(update_fields=["sale_id", "updated_at"])
        return 1
    appointment.sale_id = None
    appointment.charged_at = None
    appointment.order_id = None
    appointment.save(update_fields=["sale_id", "charged_at", "order_id", "updated_at"])
    _history(by, appointment, A.UNCHARGED, old={"sale_id": str(sale_id)})
    _event(ctx, events.APPOINTMENT_UNCHARGED, appointment, sale_id=str(sale_id))
    return 1


@operation(
    "appointment.appointment.release_check",
    kind="command",
    permission=SYSTEM,
    input=OrderVoidedIn,
    output=ReactionOut,
    ai={
        "description": "Platform reaction to sale.order.voided: the appointment whose open check was voided can open a "
        "new one, or goes on with what was split from it.",
        "risk": "normal",
    },
)
def release_check(ctx: OperationContext, data: OrderVoidedIn) -> dict:
    return _leave_check(ctx, data.order_id)


@operation(
    "appointment.appointment.follow_check",
    kind="command",
    permission=SYSTEM,
    input=OrderMergedIn,
    output=ReactionOut,
    ai={
        "description": "Platform reaction to sale.order.merged: the appointment whose open check was joined with another "
        "goes to the one that stays.",
        "risk": "normal",
    },
)
def follow_check(ctx: OperationContext, data: OrderMergedIn) -> dict:
    return _leave_check(ctx, data.from_order_id)


def _leave_check(ctx: OperationContext, order_id: UUID) -> dict:
    """The appointments waiting to be charged on ``order_id``, no longer open: each has its check where the till keeps
    what is left of it, if anywhere."""
    waiting = Appointment.objects.select_for_update().filter(order_id=order_id, sale_id__isnull=True).order_by("id")
    changed = 0
    for appointment in waiting:
        charges = _till_charges(ctx, appointment)
        changed += _goes_on(ctx, appointment, charges.open_order_id if charges else None)
    return {"changed": changed}


@operation(
    "appointment.customer.reassign",
    kind="command",
    permission=SYSTEM,
    input=MergedIn,
    output=ReactionOut,
    ai={
        "description": "Platform reaction to customer.customer.merged: the absorbed card's appointments and series move "
        "to the card that stays (the names they were booked with do not change).",
        "risk": "normal",
    },
)
def reassign_customer(ctx: OperationContext, data: MergedIn) -> dict:
    # The card that stays before the rows that move to it; one the Hub admin deleted takes nothing.
    if not lock_customers([data.id]):
        return {"changed": 0}
    series = Recurring.objects.filter(customer_id=data.absorbed_id)
    lock_series(series.values_list("id", flat=True))
    appointments = Appointment.objects.filter(customer_id=data.absorbed_id)
    lock_appointments(appointments.values_list("id", flat=True))
    moved = appointments.update(customer_id=data.id)
    moved += series.update(customer_id=data.id)
    if moved:
        record_event(
            ctx,
            events.APPOINTMENT_REASSIGNED,
            {"id": str(data.id), "absorbed_id": str(data.absorbed_id)},
        )
    return {"changed": moved}


@operation(
    "appointment.customer.erase",
    kind="command",
    permission=SYSTEM,
    input=CustomerEventIn,
    output=ReactionOut,
    ai={
        "description": "Platform reaction to customer.customer.erased: the customer's name, contact, notes and "
        "cancellation reasons are emptied in her appointments, series, their history and the notices they left; her "
        "series are paused.",
        "risk": "normal",
    },
)
def erase_customer(ctx: OperationContext, data: CustomerEventIn) -> dict:
    series = Recurring.objects.filter(customer_id=data.id)
    lock_series(series.values_list("id", flat=True))
    rows = Appointment.objects.filter(customer_id=data.id)
    lock_appointments(rows.values_list("id", flat=True))
    # By the card each notice names: one merged into hers is erased with a notice of its own (Customers).
    announced = OutboxEvent.objects.filter(name=events.APPOINTMENT_CREATED, payload__customer_id=str(data.id))
    forget_announced(announced, "customer_name")
    changed = rows.exclude(
        customer_name="",
        customer_phone="",
        customer_email="",
        notes="",
        internal_notes="",
        cancellation_reason="",
    ).update(
        customer_name="",
        customer_phone="",
        customer_email="",
        notes="",
        internal_notes="",
        cancellation_reason="",
    )
    for line in History.objects.filter(appointment__customer_id=data.id):
        new_value = {
            key: value
            for key, value in line.new_value.items()
            if key != "customer_name"
        }
        if line.reason or new_value != line.new_value:
            line.reason = ""
            line.new_value = new_value
            line.save(update_fields=["reason", "new_value"])
    changed += series.exclude(customer_name="", is_active=False).update(
        customer_name="", is_active=False
    )
    if changed:
        record_event(ctx, events.APPOINTMENT_UPDATED, {"customer_id": str(data.id)})
    return {"changed": changed}


@operation(
    "appointment.staff.release",
    kind="command",
    permission=SYSTEM,
    input=MemberEventIn,
    output=ReactionOut,
    ai={
        "description": "Platform reaction to staff.member.terminated: the professional's upcoming pending or confirmed "
        "appointments become unassigned (to hand to somebody else) and their series are paused.",
        "risk": "normal",
    },
)
def release_staff(ctx: OperationContext, data: MemberEventIn) -> dict:
    changed = 0
    own_series = Recurring.objects.filter(staff_id=data.id, deleted_at__isnull=True)
    own_series = own_series.filter(
        pk__in=lock_series(own_series.values_list("id", flat=True))
    )
    upcoming = Appointment.objects.filter(
        staff_id=data.id, status__in=MOVABLE, start__gte=now(), deleted_at__isnull=True
    )
    locked = lock_appointments(upcoming.values_list("id", flat=True))
    for appointment in upcoming.filter(pk__in=locked).order_by("start", "id"):
        name = appointment.staff_name
        appointment.staff = None
        appointment.save(update_fields=["staff", "updated_at"])
        _history(ctx, appointment, A.UNASSIGNED, old={"staff": name})
        _event(
            ctx,
            events.APPOINTMENT_UNASSIGNED,
            appointment,
            previous_staff_id=str(data.id),
        )
        changed += 1
    for series in own_series:
        series.staff = None
        series.is_active = False
        series.save(update_fields=["staff", "is_active", "updated_at"])
        record_event(ctx, events.RECURRING_UPDATED, {"id": str(series.id)})
        changed += 1
    return {"changed": changed}
