"""What the agent books for whoever writes (WHATSAPP_INBOX-F16, F19, F21, F22, F24, F25): on their own card, at once and by
the business's rules, and nobody else's; end to end (``agent_talk``)."""

import datetime as dt
import json

import pytest

from apps.appointment.models.appointments import Appointment
from apps.appointment.tests import conftest as appointments
from apps.appointment.tests.conftest import MONDAY, assign, at, make_appointment, make_member, make_service, make_settings, wall
from apps.customer.models import Customer
from apps.reservation.models import Reservation, WaitlistEntry
from apps.reservation.tests.conftest import make_reservation
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.tests.agent_talk import (
    CHAT,
    LUCIA,
    THANKS,
    a_table,
    door_takes,
    in_days,
    lucia,
    outbound,
    restaurant,
    told,
    writes,
)
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, connect, ctx_for, run
from base.tests.agent_turns import error_told, results, said, wants

pytestmark = HUB_DB_COMMITTED

#: Appointments' fixture: any time of the day can be booked.
anytime = appointments.anytime
CREATE = "appointment.appointment.create"
MOVE = "appointment.appointment.reschedule"


def marta():
    return run("customer.customer.create", {"name": "Marta Ruiz", "phone": "600999888"}, ctx_for("hub_owner"))


def salon():
    connect()
    cut, ana = make_service("Haircut", price=2000, duration=30), make_member("Ana", "López")
    assign(cut, ana)
    return cut, ana


def booking(cut, ana, start: str = "10:00", **more) -> dict:
    return {"services": [{"service_id": str(cut.id)}], "staff_id": str(ana.id), "start": wall(MONDAY, start), **more}


# ── Tables ──────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(("by_itself", "status"), [(True, "confirmed"), (False, "pending")])
def test_a_table_is_booked_at_once_by_the_restaurant_s_rule(gateway, tick, by_itself, status):
    restaurant(auto_confirm=by_itself)
    card = lucia()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=a_table())
    gateway.reply(CHAT, json=said("¡Listo! Mesa para 4."))
    writes("Mesa para 4 el sábado a las 21")

    tick()

    table = Reservation.objects.get()
    assert (table.customer_id, table.guest_phone, table.party_size) == (card.id, LUCIA, 4)
    assert (table.source, table.status) == ("whatsapp", status)
    assert outbound() == [THANKS, "¡Listo! Mesa para 4."]
    [given] = results(gateway.sent(CHAT)[1]).values()
    assert given["status"] == status and "internal_notes" not in given and "guest_phone" not in given


def test_whoever_has_no_card_gets_one_from_whatsapp_with_the_booking_and_not_before(gateway, tick):
    restaurant()
    door_takes(gateway, 3)
    gateway.reply(CHAT, json=said("¿Para cuántos?"))
    writes("Quiero mesa", 1)
    tick()
    assert Customer.objects.count() == 0
    gateway.reply(CHAT, json=a_table())
    gateway.reply(CHAT, json=said("¡Listo!"))
    writes("Para 4", 2)

    tick()

    card = Customer.objects.get()
    assert (card.name, card.phone, card.source) == ("Lucía", LUCIA, "whatsapp")
    assert Reservation.objects.get().customer_id == card.id
    tick()  # Customers tells of the new card, which takes the conversation of its number
    assert Conversation.objects.get().customer_id == card.id


def test_a_number_on_several_cards_is_left_to_the_team(gateway, tick):
    restaurant()
    lucia()
    lucia(name="Bar Lucía")
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=a_table())
    gateway.reply(CHAT, json=said("Te contestará alguien del equipo.", for_the_team="Dos fichas"))
    writes("Mesa para 4")

    tick()

    assert error_told(gateway.sent(CHAT)[1]) == "whatsapp_inbox.several_cards"
    assert Reservation.objects.count() == 0 and Conversation.objects.get().needs_attention


def test_with_no_room_they_go_on_the_waiting_list(gateway, tick):
    restaurant()
    card = lucia()
    door_takes(gateway, 2)
    entry = {"guest_name": "Lucía", "date": in_days(3).isoformat(), "preferred_time": "21:00", "party_size": 4}
    gateway.reply(CHAT, json=wants("reservation.waitlist.create", entry))
    gateway.reply(CHAT, json=said("Te he apuntado en la lista de espera."))
    writes("Mesa para 4 el sábado a las 21")

    tick()

    entry = WaitlistEntry.objects.get()
    assert (entry.customer_id, entry.guest_phone, entry.party_size) == (card.id, LUCIA, 4)


@pytest.mark.parametrize("whose", ["hers", "marta's"])
def test_they_move_their_table_and_never_somebody_else_s(gateway, tick, whose):
    restaurant()
    card = lucia() if whose == "hers" else marta()
    lucia() if whose != "hers" else None
    booked = make_reservation(date=in_days(3), time="21:00", customer_id=card.id, guest_name="X", party_size=4)
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=wants("reservation.reservation.update", {"id": str(booked.id), "time": "22:00"}))
    gateway.reply(CHAT, json=said("Hecho."))
    writes("¿Podemos pasarla a las 22?")

    tick()

    booked.refresh_from_db()
    assert booked.time == (dt.time(22, 0) if whose == "hers" else dt.time(21, 0))
    if whose != "hers":
        assert error_told(gateway.sent(CHAT)[1]) == "reservation.customer_mismatch"


def test_overbooking_is_never_the_agent_s_to_decide(gateway, tick):
    restaurant()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=a_table(overbook=True))
    gateway.reply(CHAT, json=said("No hay sitio."))
    writes("Mesa para 4 aunque esté lleno")

    tick()

    assert error_told(gateway.sent(CHAT)[1]) == "whatsapp_inbox.datum_not_taken"
    assert Reservation.objects.count() == 0


def test_they_read_their_own_bookings_and_nobody_else_s(gateway, tick):
    restaurant()
    lucia()
    make_reservation(date=in_days(3), time="21:00", guest_name="Lucía", guest_phone=LUCIA, party_size=4, internal_notes="VIP")
    make_reservation(date=in_days(3), time="20:00", guest_name="Marta", guest_phone="+34600999888", party_size=2)
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=wants("reservation.reservation.list", {"upcoming": True}))
    gateway.reply(CHAT, json=said("Tienes mesa para 4."))
    writes("¿Qué mesa tengo?")

    tick()

    [given] = results(gateway.sent(CHAT)[1]).values()
    assert [row["guest_name"] for row in given["rows"]] == ["Lucía"]
    assert "VIP" not in json.dumps(given) and "Marta" not in json.dumps(given)


# ── Appointments ────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(("by_itself", "status"), [(True, "confirmed"), (False, "pending")])
def test_an_appointment_is_booked_at_once_by_the_salon_s_rule(gateway, tick, anytime, by_itself, status):
    cut, ana = salon()
    make_settings(auto_confirm_online=by_itself)
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=wants(CREATE, booking(cut, ana)))
    gateway.reply(CHAT, json=said("¡Apuntada! El lunes a las 10:00 con Ana."))
    writes("¿Tenéis hueco el lunes a las 10 para un corte?")

    tick()

    hers, card = Appointment.objects.get(), Customer.objects.get()
    assert (hers.customer_id, hers.staff_id, hers.source, hers.status) == (card.id, ana.id, "whatsapp", status)
    assert (hers.customer_phone, hers.start) == (LUCIA, at(MONDAY, "10:00"))
    assert outbound() == [THANKS, "¡Apuntada! El lunes a las 10:00 con Ana."]
    assert str(card.id) not in told(gateway.sent(CHAT)[0])


def test_an_appointment_for_somebody_else_s_card_is_refused(gateway, tick, anytime):
    cut, ana = salon()
    other = marta()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=wants(CREATE, booking(cut, ana, customer_id=str(other.id))))
    gateway.reply(CHAT, json=said("Solo puedo reservar para ti."))
    writes("Reserva para Marta el lunes a las 10")

    tick()

    assert error_told(gateway.sent(CHAT)[1]) == "whatsapp_inbox.only_this_customer"
    assert Appointment.objects.count() == 0


def test_the_free_times_are_a_customer_s(gateway, tick, anytime):
    salon()
    make_settings(min_booking_notice=60 * 24 * 365 * 10)
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=wants("appointment.availability.slots", {"services": ["Haircut"], "date": MONDAY.isoformat()}))
    gateway.reply(CHAT, json=said("Ese día no me quedan huecos."))
    writes("¿Qué huecos tenéis el lunes?")

    tick()

    [given] = results(gateway.sent(CHAT)[1]).values()
    assert given["slots"] == []


@pytest.mark.parametrize("whose", ["hers", "marta's"])
def test_she_moves_her_appointment_and_never_somebody_else_s(gateway, tick, anytime, whose):
    cut, ana = salon()
    mine, other = lucia(), marta()
    card = mine if whose == "hers" else other
    booked = make_appointment(Customer.objects.get(pk=card.id), ana, [cut], at(MONDAY, "10:00"))
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=wants(MOVE, {"id": str(booked.id), "start": wall(MONDAY, "12:00")}))
    gateway.reply(CHAT, json=said("Hecho."))
    writes("¿Me la cambias a las 12?")

    tick()

    booked.refresh_from_db()
    assert booked.start == at(MONDAY, "12:00" if whose == "hers" else "10:00")
    if whose != "hers":
        assert error_told(gateway.sent(CHAT)[1]) == "appointment.appointment_not_found"
