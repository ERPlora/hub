"""Which booking the automatic answer changes or cancels (WHATSAPP_INBOX-F22, F25): the next one of whoever writes that
still stands, whatever else they cancelled, end to end as ``test_relay_auto_replies.py``."""

import datetime as dt

import pytest
from django.utils import timezone

from apps.appointment.tests.conftest import MONDAY, at, make_appointment
from apps.customer.models import Customer
from apps.flow.models import Question
from apps.reservation.models import Reservation
from apps.reservation.tests.conftest import make_reservation
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, ctx_for, run
from apps.whatsapp_inbox.tests.test_relay_auto_replies import (
    CANCEL_APPOINTMENT,
    CHAT,
    LUCIA,
    answer_yes,
    door_takes,
    lucia_writes,
    outbound,
    restaurant,
    salon,
)
from base.tests.assistant_turns import said, wants

pytestmark = HUB_DB_COMMITTED

#: A cancelled one beside the one that stands: how many days after it, and whether it was booked before it.
CANCELLED = pytest.mark.parametrize(
    ("days", "first"), [(0, True), (0, False), (1, True)], ids=["same_time_older", "same_time_newer", "a_later_day"]
)


def lucia() -> Customer:
    card = run("customer.customer.create", {"name": "Lucía Pérez", "phone": "600111222"}, ctx_for("hub_owner"))
    return Customer.objects.get(pk=card.id)


def table(card: Customer, days: int, status: str) -> Reservation:
    day = timezone.localdate() + dt.timedelta(days=days)
    return make_reservation(
        date=day, time="21:00", status=status, customer_id=card.pk, guest_name="Lucía", guest_phone=LUCIA, party_size=4
    )


def booked(book, days: int, first: bool):
    """``(standing, cancelled)``, made in the order asked."""
    if first:
        cancelled = book(days, "cancelled")
        return book(0, "confirmed"), cancelled
    return book(0, "confirmed"), book(days, "cancelled")


def told(gateway) -> str:
    return gateway.sent(CHAT)[0].body["messages"][0]["content"]


@CANCELLED
def test_a_guest_with_a_cancelled_reservation_too_cancels_the_one_that_stands(
    gateway, tick, django_capture_on_commit_callbacks, days, first
):
    restaurant()
    door_takes(gateway, 2)
    card = lucia()
    standing, cancelled = booked(lambda later, status: table(card, 3 + later, status), days, first)
    gateway.reply(CHAT, json=wants("reservation.reservation.cancel", {"id": str(standing.id)}))
    gateway.reply(CHAT, json=said("Hecho: tu reserva queda anulada."))
    lucia_writes("Anula mi reserva")

    tick()

    assert str(standing.id) in told(gateway)
    assert str(cancelled.id) not in told(gateway)
    assert Question.objects.count() == 1

    answer_yes(django_capture_on_commit_callbacks)
    tick()

    standing.refresh_from_db()
    assert standing.status == Reservation.Status.CANCELLED
    assert outbound()[-1] == "Hecho: tu reserva queda anulada."


def test_a_guest_with_several_reservations_is_heard_about_the_next_one(gateway, tick):
    restaurant()
    door_takes(gateway, 2)
    card = lucia()
    after, following = table(card, 9, "confirmed"), table(card, 2, "pending")
    gateway.reply(CHAT, json=said("¿La anulo?"))
    lucia_writes("Anula mi reserva")

    tick()

    assert str(following.id) in told(gateway)
    assert str(after.id) not in told(gateway)


@CANCELLED
def test_a_customer_with_a_cancelled_appointment_too_cancels_the_one_that_stands(
    gateway, tick, django_capture_on_commit_callbacks, days, first
):
    cut, ana = salon()
    door_takes(gateway, 2)
    card = lucia()
    start = at(MONDAY, "10:00")

    def book(later: int, status: str):
        return make_appointment(card, ana, [cut], start + dt.timedelta(days=later), status=status)

    standing, cancelled = booked(book, days, first)
    gateway.reply(CHAT, json=wants(CANCEL_APPOINTMENT, {"id": str(standing.id)}))
    gateway.reply(CHAT, json=said("Hecho: tu cita queda anulada."))
    lucia_writes("Anula mi cita")

    tick()

    assert str(standing.id) in told(gateway)
    assert str(cancelled.id) not in told(gateway)

    answer_yes(django_capture_on_commit_callbacks)
    tick()

    standing.refresh_from_db()
    assert standing.status == "cancelled"
    assert outbound()[-1] == "Hecho: tu cita queda anulada."
