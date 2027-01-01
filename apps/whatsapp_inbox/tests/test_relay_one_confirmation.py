"""One confirmation per booking (WHATSAPP_INBOX-F16, F23, F24, F26): what the agent books in the conversation and confirms
by itself is told by its answer alone; the notice of Automatizaciones tells what the business confirms afterwards, and
what is born confirmed elsewhere. End to end: the worker's real relay, Automatizaciones' engine, Reservas' and Citas' real
operations and erplora.com's doors (``agent_talk``)."""

from apps.appointment.models.appointments import Appointment
from apps.appointment.tests.conftest import MONDAY, assign, make_member, make_service, make_settings, wall, without_hours
from apps.flow.models import FlowRun
from apps.reservation.models import Reservation
from apps.whatsapp_inbox.tests.agent_talk import CHAT, LUCIA, THANKS, a_table, door_takes, lucia, outbound, restaurant, writes
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, connect, ctx_for, run
from base.tests.agent_turns import said, wants

pytestmark = HUB_DB_COMMITTED

TABLE_NOTICE = "whatsapp_inbox/reservation_confirmed"
DIARY_NOTICE = "whatsapp_inbox/appointment_confirmed"
CREATE_APPOINTMENT = "appointment.appointment.create"
BOOKED = "¡Listo! Mesa para 4 a las 21:00."


def table_booked(gateway, tick, *, auto_confirm: bool) -> Reservation:
    """The restaurant with the notice on: Lucía asks for a table and the agent books it."""
    restaurant(auto_confirm=auto_confirm)
    run("flow.recipe.enable", {"recipe": TABLE_NOTICE}, ctx_for("hub_owner"))
    door_takes(gateway, 4)
    gateway.reply(CHAT, json=a_table())
    gateway.reply(CHAT, json=said(BOOKED))
    writes("Mesa para 4 el sábado a las 21")
    tick()
    tick()
    return Reservation.objects.get()


def notices(event: str) -> list[FlowRun]:
    return list(FlowRun.objects.filter(event_name=event).order_by("started_at", "id"))


def skipped(row: FlowRun) -> list[str]:
    return [entry["step"] for entry in row.log if entry["outcome"] == "skipped"]


def test_a_table_booked_in_the_conversation_and_confirmed_by_itself_is_told_once_by_the_answer(gateway, tick):
    reservation = table_booked(gateway, tick, auto_confirm=True)

    assert outbound() == [THANKS, BOOKED]
    assert (reservation.status, reservation.source, reservation.guest_phone) == ("confirmed", "whatsapp", LUCIA)
    [notice] = notices("reservation.reservation.status_changed")
    assert (notice.status, skipped(notice)) == ("succeeded", ["s5", "s6"])


def test_a_table_booked_in_the_conversation_that_the_restaurant_confirms_later_is_told_by_the_notice(gateway, tick):
    reservation = table_booked(gateway, tick, auto_confirm=False)
    assert (reservation.status, reservation.source) == ("pending", "whatsapp")
    assert outbound() == [THANKS, BOOKED]

    run("reservation.reservation.confirm", {"id": str(reservation.id)}, ctx_for("hub_admin"))
    tick()

    [notice] = outbound()[2:]
    assert notice.startswith("Confirmed! We are expecting you on ")
    assert notice.endswith(" at 9:00\u202fPM, table for 4.")
    [run_row] = notices("reservation.reservation.status_changed")
    assert (run_row.status, skipped(run_row)) == ("succeeded", ["s6"])


def booking(**more) -> dict:
    """Monday at 10:00, a haircut with Ana, in a salon with the notice on."""
    without_hours()
    connect()
    cut, ana = make_service("Haircut", price=2000, duration=30), make_member("Ana", "López")
    assign(cut, ana)
    run("flow.recipe.enable", {"recipe": DIARY_NOTICE}, ctx_for("hub_owner"))
    return {"services": [{"service_id": str(cut.id)}], "staff_id": str(ana.id), "start": wall(MONDAY, "10:00"), **more}


def appointment_booked(gateway, tick, *, auto_confirm: bool, answer: str) -> Appointment:
    asked = booking()
    make_settings(auto_confirm_online=auto_confirm)
    door_takes(gateway, 4)
    gateway.reply(CHAT, json=wants(CREATE_APPOINTMENT, asked))
    gateway.reply(CHAT, json=said(answer))
    writes("Corte el lunes a las 10")
    tick()
    tick()
    return Appointment.objects.get()


def test_an_appointment_booked_in_the_conversation_and_confirmed_by_itself_is_told_once_by_the_answer(gateway, tick):
    answer = "¡Reservada! Te espero el lunes a las 10:00 con Ana."
    appointment = appointment_booked(gateway, tick, auto_confirm=True, answer=answer)

    assert outbound() == [THANKS, answer]
    assert (appointment.status, appointment.source) == ("confirmed", "whatsapp")
    [notice] = notices("appointment.appointment.confirmed")
    assert (notice.status, skipped(notice)) == ("succeeded", ["s6", "s7"])


def test_an_appointment_booked_in_the_conversation_that_the_salon_confirms_later_is_told_by_the_notice(gateway, tick):
    answer = "¡Apuntada! El salón te confirma el lunes a las 10:00 con Ana."
    appointment = appointment_booked(gateway, tick, auto_confirm=False, answer=answer)
    assert (appointment.status, outbound()) == ("pending", [THANKS, answer])

    run("appointment.appointment.confirm", {"id": str(appointment.id)}, ctx_for("hub_admin"))
    tick()

    [notice] = outbound()[2:]
    assert notice.startswith("Confirmed! We are expecting you on Monday, ")
    assert notice.endswith(" at 10:00\u202fAM for your Haircut with Ana López.")


def test_an_appointment_she_books_online_and_confirms_by_itself_is_told_by_the_notice(gateway, tick):
    asked = booking(source="online")
    make_settings(auto_confirm_online=True)
    run("whatsapp_inbox.settings.update", {"auto_reply": False}, ctx_for("hub_owner"))
    door_takes(gateway, 1)
    writes("Hola")
    run(CREATE_APPOINTMENT, {**asked, "customer_id": str(lucia().id)}, ctx_for("hub_admin"))
    tick()

    assert Appointment.objects.get().status == "confirmed"
    [notice] = outbound()
    assert notice.endswith(" at 10:00\u202fAM for your Haircut with Ana López.")
