"""What a customer already asked for in her conversation is never proposed twice nor told as pending once the business said
no (WHATSAPP_INBOX-F24, F25, F43), end to end as ``test_relay_auto_replies.py``: the assistant hears how each of its
earlier proposals stands, and an identical one is refused while the first waits."""

import datetime as dt

import pytest
from django.utils import timezone

from apps.flow.models import Flow, Question
from apps.reservation.models import Reservation
from apps.reservation.tests.conftest import make_reservation
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, NOW, ctx_for, receive, run
from apps.whatsapp_inbox.tests.test_relay_auto_replies import (
    CHAT,
    CREATE_APPOINTMENT,
    MONDAY,
    THANKS,
    WAIT,
    anytime,  # noqa: F401 - the fixture
    booking,
    door_takes,
    outbound,
    restaurant,
    salon,
    wall,
)
from base.business import business_zone
from base.tenancy.context import current_alias
from base.tests.assistant_turns import error_told, said, wants

pytestmark = HUB_DB_COMMITTED

BOOK = "reservation.reservation.create"
CANCEL = "reservation.reservation.cancel"
PRICE = "El gazpacho cuesta 5,50 €."
LUCIA = "34600111222"


def table(**more) -> dict:
    day = timezone.localdate() + dt.timedelta(days=3)
    return {"guest_name": "Lucía", "date": day.isoformat(), "time": "21:00", "party_size": 2, "source": "whatsapp"} | more


@pytest.fixture
def writes(tick):
    """A message of a customer (Lucía's, but for another ``phone``), and the worker's turn that answers it."""
    count = iter(range(1, 100))

    def message(text: str, phone: str = LUCIA) -> None:
        receive(f"wamid.IN{next(count)}", phone, contact_name="Lucía", text=text, sent_at=NOW.isoformat())
        tick()

    return message


@pytest.fixture
def answers(tick, django_capture_on_commit_callbacks):
    """The owner's yes or no to the one proposal that waits, and the worker's turn after it."""

    def answer(approve: bool) -> None:
        waiting = Question.objects.get(status=Question.Status.PENDING)
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            run("flow.question.answer", {"id": str(waiting.id), "approve": approve}, ctx_for("hub_owner"))
        tick()

    return answer


def instructions(gateway) -> str:
    return gateway.sent(CHAT)[-1].body["instructions"]


def waiting() -> int:
    return Question.objects.filter(status=Question.Status.PENDING).count()


def asks_for_a_table(gateway, writes) -> None:
    restaurant()
    door_takes(gateway, 6)
    gateway.reply(CHAT, json=wants(BOOK, table()))
    writes("Mesa para 2 el viernes a las 21")
    assert waiting() == 1


def test_after_a_no_the_next_question_is_answered_knowing_the_business_said_no(gateway, writes, answers):
    asks_for_a_table(gateway, writes)
    assert "already asked for" not in instructions(gateway)  # nothing was proposed before her first message
    answers(False)
    gateway.reply(CHAT, json=said(PRICE))

    writes("¿Cuánto cuesta el gazpacho?")

    assert f"{BOOK}: the business said no" in instructions(gateway)
    assert "waits for the business's yes" not in instructions(gateway)
    assert outbound() == [THANKS, WAIT, PRICE]
    assert waiting() == 0


def test_after_a_no_what_they_ask_for_again_is_proposed_again(gateway, writes, answers):
    asks_for_a_table(gateway, writes)
    answers(False)
    gateway.reply(CHAT, json=wants(BOOK, table()))

    writes("Vuelve a intentarlo: mesa para 2 el viernes a las 21")

    assert waiting() == 1
    assert outbound() == [THANKS, WAIT, WAIT]


def test_while_a_proposal_waits_the_same_one_is_not_made_twice_and_the_question_is_answered(gateway, writes):
    asks_for_a_table(gateway, writes)
    # As the model may write it the second time: the same booking, said another way.
    gateway.reply(CHAT, json=wants(BOOK, table(time="21:00:00", party_size="2")))
    gateway.reply(CHAT, json=said(PRICE))

    writes("¿Cuánto cuesta el gazpacho?")

    assert Question.objects.count() == 1
    assert f"{BOOK}: it waits for the business's yes" in instructions(gateway)
    assert error_told(gateway.sent(CHAT)[-1]) == "flow.already_waiting"
    assert outbound() == [THANKS, WAIT, PRICE]  # one notice to wait per proposal


@pytest.mark.parametrize(
    "again",
    [
        {"attempt_key": "second-try-1"},
        {"notes": "Lo ha pedido por WhatsApp"},
        {"internal_notes": "Cliente de WhatsApp"},
        {"guest_name": "Lucía Pérez"},
    ],
)
def test_the_same_table_is_the_same_proposal_whatever_the_assistant_writes_beside_it(gateway, writes, again):
    asks_for_a_table(gateway, writes)
    gateway.reply(CHAT, json=wants(BOOK, table(**again)))
    gateway.reply(CHAT, json=said(PRICE))

    writes("¿Cuánto cuesta el gazpacho?")

    assert Question.objects.count() == 1


def test_the_same_cancellation_with_another_reason_is_not_proposed_twice(gateway, writes):
    restaurant()
    door_takes(gateway, 6)
    standing = make_reservation(guest_phone=f"+{LUCIA}", date=timezone.localdate() + dt.timedelta(days=3))
    gateway.reply(CHAT, json=wants(CANCEL, {"id": str(standing.id)}))
    writes("Anula mi reserva")
    gateway.reply(CHAT, json=wants(CANCEL, {"id": str(standing.id), "reason": "El cliente lo pidió por WhatsApp"}))
    gateway.reply(CHAT, json=said(PRICE))

    writes("¿Cuánto cuesta el gazpacho?")

    assert Question.objects.count() == 1


def test_the_same_appointment_said_by_names_and_with_its_zone_is_not_proposed_twice(gateway, writes, anytime):  # noqa: F811
    cut, ana = salon()
    door_takes(gateway, 6)
    gateway.reply(CHAT, json=wants(CREATE_APPOINTMENT, booking(cut, ana)))
    writes("Corte el lunes a las 10 con Ana")
    start = dt.datetime.fromisoformat(wall(MONDAY, "10:00")).replace(tzinfo=business_zone()).isoformat()
    named = {"services": [{"service": "haircut"}], "staff": "Ana", "start": start}
    gateway.reply(CHAT, json=wants(CREATE_APPOINTMENT, named))
    gateway.reply(CHAT, json=said(PRICE))

    writes("¿Cuánto cuesta el tinte?")

    assert Question.objects.count() == 1


def test_an_appointment_at_another_time_is_another_proposal(gateway, writes, anytime):  # noqa: F811
    cut, ana = salon()
    door_takes(gateway, 6)
    gateway.reply(CHAT, json=wants(CREATE_APPOINTMENT, booking(cut, ana)))
    writes("Corte el lunes a las 10 con Ana")
    gateway.reply(CHAT, json=wants(CREATE_APPOINTMENT, booking(cut, ana, "11:00")))

    writes("Mejor a las 11")

    assert waiting() == 2


def test_a_table_for_more_guests_is_another_proposal(gateway, writes):
    asks_for_a_table(gateway, writes)
    gateway.reply(CHAT, json=wants(BOOK, table(party_size=4)))

    writes("Al final somos 4")

    assert waiting() == 2


def test_an_answer_the_owner_turned_on_before_does_not_wait_for_the_update(gateway, writes):
    asks_for_a_table(gateway, writes)
    flow = Flow.objects.get()
    flow.steps = [
        {**step, "prompt": "Answer {{steps.s1.message}}"} if step["kind"] == "assistant" else step for step in flow.steps
    ]
    flow.save()
    gateway.reply(CHAT, json=wants(BOOK, table()))
    gateway.reply(CHAT, json=said(PRICE))

    writes("¿Cuánto cuesta el gazpacho?")

    assert Question.objects.count() == 1
    assert f"{BOOK}: it waits for the business's yes" in instructions(gateway)


def test_another_time_or_another_customer_s_same_table_is_another_proposal(gateway, writes):
    asks_for_a_table(gateway, writes)
    gateway.reply(CHAT, json=wants(BOOK, table(time="22:00")))
    writes("Mejor a las 22")
    assert waiting() == 2

    gateway.reply(CHAT, json=wants(BOOK, table()))
    writes("Mesa para 2 el viernes a las 21", phone="34600999888")

    assert waiting() == 3
    assert "already asked for" not in instructions(gateway)  # never what another customer asked for


def test_a_booking_done_is_told_as_done(gateway, writes, answers):
    asks_for_a_table(gateway, writes)
    gateway.reply(CHAT, json=said("¡Listo! Mesa para 2."))
    answers(True)
    gateway.reply(CHAT, json=said(PRICE))

    writes("¿Cuánto cuesta el gazpacho?")

    assert f"{BOOK}: the business said yes and it is done" in instructions(gateway)
    assert Reservation.objects.count() == 1


def test_a_cancellation_the_business_refused_is_not_told_as_pending(gateway, writes, answers):
    restaurant()
    door_takes(gateway, 6)
    standing = make_reservation(guest_phone=f"+{LUCIA}", date=timezone.localdate() + dt.timedelta(days=3))
    gateway.reply(CHAT, json=wants(CANCEL, {"id": str(standing.id)}))
    writes("Anula mi reserva")
    answers(False)
    gateway.reply(CHAT, json=said(PRICE))

    writes("¿Cuánto cuesta el gazpacho?")

    assert f"{CANCEL}: the business said no" in instructions(gateway)
    assert "not pending" in instructions(gateway)
    assert Conversation.objects.count() == 1
