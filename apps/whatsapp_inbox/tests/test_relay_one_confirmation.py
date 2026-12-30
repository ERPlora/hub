"""One confirmation per booking (WHATSAPP_INBOX-F16, F23, F24, F26): with «Reservar mesa» or «Reservar citas» on, both
the automatic answer and the confirmation notice are on. What is booked in the conversation and confirms by itself on
the owner's yes is told by the answer alone; the notice tells what the business confirms afterwards, and what is born
confirmed elsewhere. End to end as ``test_relay_auto_replies.py``: the worker's real relay, Automatizaciones' engine,
Reservas' and Citas' real operations and erplora.com's doors (``base.tests.fake_gateway``)."""

import datetime as dt

from django.utils import timezone

from apps.appointment.models.appointments import Appointment
from apps.appointment.tests.conftest import (  # noqa: F401 - anytime is a fixture
    anytime,
    assign,
    make_member,
    make_service,
    make_settings,
)
from apps.flow.models import FlowRun
from apps.reservation.models import Reservation
from apps.reservation.tests.conftest import set_rules
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, connect, ctx_for, run
from apps.whatsapp_inbox.tests.test_relay_auto_replies import (
    CHAT,
    CREATE_APPOINTMENT,
    DIARY_THANKS,
    DIARY_WAIT,
    LUCIA,
    THANKS,
    WAIT,
    answer_yes,
    booking,
    door_takes,
    lucia_writes,
    outbound,
    restaurant,
    salon,
)
from base.tests.assistant_turns import said, wants
from base.tests.fake_gateway import gateway  # noqa: F401 - the fixture

pytestmark = HUB_DB_COMMITTED

TABLE_NOTICE = "whatsapp_inbox/reservation_confirmed"
DIARY_NOTICE = "whatsapp_inbox/appointment_confirmed"
BOOKED = "¡Listo! Mesa para 4 a las 21:00."
NOTED = "¡Apuntada! El restaurante te confirma la mesa para 4 a las 21:00."


def table_wanted(gateway, answer: str) -> None:  # noqa: F811 - the fixture
    """The assistant asks to book Lucía's table in three days at 21:00 for four, saying nothing of how it was booked,
    and says ``answer`` once it is done."""
    day = timezone.localdate() + dt.timedelta(days=3)  # Reservas reads the real calendar
    table = {"guest_name": "Lucía", "date": day.isoformat(), "time": "21:00", "party_size": 4}
    gateway.reply(CHAT, json=wants("reservation.reservation.create", table))
    gateway.reply(CHAT, json=said(answer))


def table_booked_on_the_yes(gateway, tick, capture, *, auto_confirm: bool, answer: str) -> Reservation:  # noqa: F811
    """The restaurant with both automations on: Lucía asks for a table and the owner says yes."""
    restaurant()
    set_rules(auto_confirm=auto_confirm)
    run("flow.recipe.enable", {"recipe": TABLE_NOTICE}, ctx_for("hub_owner"))
    door_takes(gateway, 4)
    table_wanted(gateway, answer)
    lucia_writes()
    tick()
    answer_yes(capture)
    tick()
    tick()
    return Reservation.objects.get()


def notices(event: str) -> list[FlowRun]:
    return list(FlowRun.objects.filter(event_name=event).order_by("started_at", "id"))


def skipped(row: FlowRun) -> list[str]:
    return [entry["step"] for entry in row.log if entry["outcome"] == "skipped"]


def test_a_table_booked_in_the_conversation_and_confirmed_on_the_yes_is_told_once_by_the_answer(
    gateway, tick, django_capture_on_commit_callbacks  # noqa: F811 - the fixture
):
    reservation = table_booked_on_the_yes(
        gateway, tick, django_capture_on_commit_callbacks, auto_confirm=True, answer=BOOKED
    )

    assert outbound() == [THANKS, WAIT, BOOKED]
    assert (reservation.status, reservation.source, reservation.guest_phone) == ("confirmed", "whatsapp", LUCIA)
    [notice] = notices("reservation.reservation.status_changed")
    assert (notice.status, skipped(notice)) == ("succeeded", ["s5", "s6"])


def test_a_table_booked_in_the_conversation_that_the_restaurant_confirms_later_is_told_by_the_notice(
    gateway, tick, django_capture_on_commit_callbacks  # noqa: F811 - the fixture
):
    reservation = table_booked_on_the_yes(
        gateway, tick, django_capture_on_commit_callbacks, auto_confirm=False, answer=NOTED
    )
    assert (reservation.status, reservation.source) == ("pending", "whatsapp")
    assert outbound() == [THANKS, WAIT, NOTED]

    run("reservation.reservation.confirm", {"id": str(reservation.id)}, ctx_for("hub_admin"))
    tick()

    assert outbound()[:3] == [THANKS, WAIT, NOTED]
    [notice] = outbound()[3:]
    assert notice.startswith("Confirmed! We are expecting you on ")
    assert notice.endswith(" at 21:00, table for 4.")
    [run_row] = notices("reservation.reservation.status_changed")
    assert (run_row.status, skipped(run_row)) == ("succeeded", ["s6"])


def appointment_booked_on_the_yes(gateway, tick, capture, *, auto_confirm: bool, answer: str) -> Appointment:  # noqa: F811
    """The salon with both automations on: Lucía asks for a haircut on Monday at 10:00 and the owner says yes."""
    cut, ana = salon()
    make_settings(auto_confirm_online=auto_confirm)
    run("flow.recipe.enable", {"recipe": DIARY_NOTICE}, ctx_for("hub_owner"))
    door_takes(gateway, 4)
    gateway.reply(CHAT, json=wants(CREATE_APPOINTMENT, booking(cut, ana)))
    gateway.reply(CHAT, json=said(answer))
    lucia_writes("Corte el lunes a las 10")
    tick()
    answer_yes(capture)
    tick()
    tick()
    return Appointment.objects.get()


def test_an_appointment_booked_in_the_conversation_and_confirmed_on_the_yes_is_told_once_by_the_answer(
    gateway, tick, anytime, django_capture_on_commit_callbacks  # noqa: F811 - the fixture
):
    answer = "¡Reservada! Te espero el lunes a las 10:00 con Ana."
    appointment = appointment_booked_on_the_yes(
        gateway, tick, django_capture_on_commit_callbacks, auto_confirm=True, answer=answer
    )

    assert outbound() == [DIARY_THANKS, DIARY_WAIT, answer]
    assert (appointment.status, appointment.source) == ("confirmed", "whatsapp")
    [notice] = notices("appointment.appointment.confirmed")
    assert (notice.status, skipped(notice)) == ("succeeded", ["s6", "s7"])


def test_an_appointment_booked_in_the_conversation_that_the_salon_confirms_later_is_told_by_the_notice(
    gateway, tick, anytime, django_capture_on_commit_callbacks  # noqa: F811 - the fixture
):
    answer = "¡Apuntada! El salón te confirma el lunes a las 10:00 con Ana."
    appointment = appointment_booked_on_the_yes(
        gateway, tick, django_capture_on_commit_callbacks, auto_confirm=False, answer=answer
    )
    assert (appointment.status, outbound()) == ("pending", [DIARY_THANKS, DIARY_WAIT, answer])

    run("appointment.appointment.confirm", {"id": str(appointment.id)}, ctx_for("hub_admin"))
    tick()

    [notice] = outbound()[3:]
    assert notice.startswith("Confirmed! We are expecting you on Monday, ")
    assert notice.endswith(" at 10:00 for your Haircut with Ana López.")
    [run_row] = notices("appointment.appointment.confirmed")
    assert (run_row.status, skipped(run_row)) == ("succeeded", ["s7"])


def test_an_appointment_she_books_online_and_confirms_by_itself_is_told_by_the_notice(
    gateway, tick, anytime  # noqa: F811 - the fixture
):
    connect()
    cut = make_service("Haircut", price=2000, duration=30)
    ana = make_member("Ana", "López")
    assign(cut, ana)
    make_settings(auto_confirm_online=True)
    run("flow.recipe.enable", {"recipe": DIARY_NOTICE}, ctx_for("hub_owner"))
    door_takes(gateway, 1)
    lucia_writes("Hola")  # her conversation; no answer is turned on here
    card = run("customer.customer.create", {"name": "Lucía Pérez", "phone": "600111222"}, ctx_for("hub_owner"))
    online = {**booking(cut, ana), "customer_id": str(card.id), "source": "online"}
    run(CREATE_APPOINTMENT, online, ctx_for("hub_admin"))
    tick()

    assert Appointment.objects.get().status == "confirmed"
    [notice] = outbound()
    assert notice.endswith(" at 10:00 for your Haircut with Ana López.")
    [run_row] = notices("appointment.appointment.confirmed")
    assert (run_row.status, skipped(run_row)) == ("succeeded", ["s6"])
