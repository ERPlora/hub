"""The automatic reply keeps quiet while a person of the team has the conversation (WHATSAPP_INBOX-F41) and tells whoever
waits for the owner's yes that it is being checked (F21, F24), end to end as ``test_relay_auto_replies.py``."""

import datetime as dt

import pytest
from django.utils import timezone

from apps.appointment.tests import conftest as appointments
from apps.flow.models import FlowRun, Question
from apps.reservation.models import Reservation
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, NOW, ctx_for, receive, run, send, system
from apps.whatsapp_inbox.tests.test_relay_auto_replies import (
    CHAT,
    CREATE_APPOINTMENT,
    DIARY_WAIT,
    SORRY,
    THANKS,
    answer_yes,
    booking,
    door_takes,
    outbound,
    restaurant,
    salon,
)
from base.tenancy.context import current_alias
from base.tests.agent_turns import said, wants

pytestmark = HUB_DB_COMMITTED

#: Appointments' fixture: any time of the day can be booked.
anytime = appointments.anytime
WAIT = "Lo consulto con el restaurante y te confirmo enseguida."


def writes(text: str, number: int) -> None:
    receive(f"wamid.IN{number}", "34600111222", contact_name="Lucía", text=text, sent_at=NOW.isoformat())


def echo(text: str = "Hola Lucía, soy Luis", after: dt.timedelta = dt.timedelta(minutes=1)) -> None:
    """What leaves the phone ``after`` the customer's message."""
    sent_at = (NOW + after).isoformat()
    receive("wamid.ECHO", "34600111222", direction="outbound", text=text, contact_name="", sent_at=sent_at)


def used() -> list[tuple[str, bool]]:
    log = FlowRun.objects.get().log
    return [(entry["operation"], entry["ok"]) for entry in log if entry["outcome"] == "assistant_used"]


def fails(gateway) -> None:
    quota = {"code": "agent.quota_exceeded", "message": "x", "retriable": False}
    gateway.reply(CHAT, status=429, json={"error": quota})


def table(**fields) -> dict:
    day = timezone.localdate() + dt.timedelta(days=3)
    asked = {"guest_name": "Lucía", "date": day.isoformat(), "time": "21:00", "party_size": 4, "source": "whatsapp"}
    return wants("reservation.reservation.create", asked | fields)


@pytest.mark.parametrize("person", ["inbox", "phone", "assigned"])
def test_once_a_person_has_the_conversation_the_automatic_reply_keeps_quiet_in_it(gateway, tick, make_user, person):
    restaurant()
    door_takes(gateway, 3)
    gateway.reply(CHAT, json=said("¿Para qué día?"))
    writes("Quiero una mesa", 1)
    tick()
    conversation = Conversation.objects.get()
    luis = ctx_for("hub_admin", actor=make_user("luis"))
    if person == "inbox":
        send({"id": str(conversation.id), "text": "Hola Lucía, soy Luis"}, luis)
    elif person == "phone":
        echo()
    else:
        run("whatsapp_inbox.conversation.assign", {"id": str(conversation.id), "assignee": "me"}, luis)
    before = outbound()

    writes("El sábado a las 21", 2)
    tick()

    assert outbound() == before
    assert len(gateway.sent(CHAT)) == 1
    assert FlowRun.objects.count() == 1


def test_resumed_it_answers_the_next_message_with_what_the_person_said(gateway, tick):
    restaurant()
    door_takes(gateway, 3)
    gateway.reply(CHAT, json=said("¡Hola! ¿Qué necesitas?"))
    writes("Hola", 1)
    tick()
    echo()
    run("whatsapp_inbox.conversation.resume_auto_reply", {"id": str(Conversation.objects.get().id)})
    gateway.reply(CHAT, json=said("¿Cuántos sois?"))
    writes("Una mesa el sábado a las 21", 2)

    tick()

    assert "Business: Hola Lucía, soy Luis" in gateway.sent(CHAT)[-1].body["messages"][0]["content"]
    assert outbound()[-1] == "¿Cuántos sois?"


def test_a_person_who_steps_in_while_the_assistant_thinks_is_the_only_voice(gateway, tick, monkeypatch):
    from apps.agent import gateway as doors

    restaurant()
    door_takes(gateway, 1)
    gateway.reply(CHAT, json=said("¿Para qué día?"))
    turn = doors.turn

    def answered_meanwhile(*args, **kwargs):
        echo()
        return turn(*args, **kwargs)

    monkeypatch.setattr(doors, "turn", answered_meanwhile)
    writes("Quiero una mesa", 1)

    tick()

    assert outbound() == [THANKS, "Hola Lucía, soy Luis"]
    assert Conversation.objects.get().needs_attention is False


def test_the_away_message_of_the_phone_while_the_assistant_thinks_does_not_lose_its_answer(gateway, tick, monkeypatch):
    from apps.agent import gateway as doors

    restaurant()
    door_takes(gateway, 3)
    gateway.reply(CHAT, json=said("Sí, hoy abrimos a las 20:00."))
    turn = doors.turn

    def away_meanwhile(*args, **kwargs):
        echo("No estamos disponibles", dt.timedelta(seconds=3))
        return turn(*args, **kwargs)

    monkeypatch.setattr(doors, "turn", away_meanwhile)
    writes("Hola, ¿abrís hoy?", 1)
    tick()
    assert outbound()[-1] == "Sí, hoy abrimos a las 20:00."

    gateway.reply(CHAT, json=said("¿Cuántos sois?"))
    monkeypatch.setattr(doors, "turn", turn)
    writes("Quiero mesa", 2)
    tick()
    assert outbound()[-1] == "¿Cuántos sois?"


def test_the_guest_who_waits_for_your_yes_is_told_once_in_their_language(
    gateway, tick, django_capture_on_commit_callbacks
):
    restaurant()
    door_takes(gateway, 4)
    gateway.reply(CHAT, json=said("¿Cuántos sois?"))
    gateway.reply(CHAT, json=table(meanwhile=WAIT))
    gateway.reply(CHAT, json=said("¡Listo! Mesa para 4 a las 21:00."))
    writes("Mesa el sábado a las 21", 1)
    tick()
    writes("Somos 4", 2)
    tick()

    assert outbound() == [THANKS, "¿Cuántos sois?", WAIT]
    assert Reservation.objects.count() == 0
    tick()
    assert outbound()[-1] == WAIT and len(outbound()) == 3

    # A person writes meanwhile: your yes is still answered.
    echo()
    answer_yes(django_capture_on_commit_callbacks)
    tick()
    assert Reservation.objects.get().party_size == 4
    assert outbound() == [THANKS, "¿Cuántos sois?", WAIT, "Hola Lucía, soy Luis", "¡Listo! Mesa para 4 a las 21:00."]


def test_she_waits_for_the_salon_with_its_own_words_when_the_assistant_gives_none(gateway, tick, anytime):
    cut, ana = salon()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=wants(CREATE_APPOINTMENT, booking(cut, ana, "11:30")))
    writes("Un corte el lunes a las 11:30", 1)

    tick()

    assert outbound()[-1] == DIARY_WAIT
    assert Question.objects.get().status == Question.Status.PENDING


def test_a_person_who_has_the_conversation_is_not_talked_over_by_the_notice_to_wait(gateway, tick, monkeypatch):
    from apps.agent import gateway as doors

    restaurant()
    door_takes(gateway, 1)
    gateway.reply(CHAT, json=table(meanwhile=WAIT))
    turn = doors.turn

    def answered_meanwhile(*args, **kwargs):
        echo()
        return turn(*args, **kwargs)

    monkeypatch.setattr(doors, "turn", answered_meanwhile)
    writes("Mesa para 4 el sábado a las 21", 1)

    tick()

    assert WAIT not in outbound()
    assert Question.objects.get().status == Question.Status.PENDING
    assert ("whatsapp_inbox.message.auto_reply", False) in used()


def told_to_wait(gateway, tick) -> None:
    """The guest asked for a table and waits for the owner's yes, as they were told."""
    restaurant()
    door_takes(gateway, 4)
    gateway.reply(CHAT, json=table(meanwhile=WAIT))
    writes("Mesa para 4 el sábado a las 21", 1)
    tick()
    assert outbound()[-1] == WAIT


def close_the_question(how: str, tick, django_capture_on_commit_callbacks) -> None:
    question = Question.objects.get()
    if how == "no":
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            run("flow.question.answer", {"id": str(question.id), "approve": False}, ctx_for("hub_owner"))
        return
    past = timezone.now() - dt.timedelta(minutes=1)
    Question.objects.filter(pk=question.pk).update(expires_at=past)
    FlowRun.objects.update(resume_at=past)
    system("flow.question.expire_due", {})


@pytest.mark.parametrize("how", ["no", "nobody"])
def test_who_was_told_to_wait_and_gets_no_yes_is_still_seen_waiting(
    gateway, tick, django_capture_on_commit_callbacks, how
):
    told_to_wait(gateway, tick)
    assert run("whatsapp_inbox.conversation.count_awaiting_reply", {}).count == 0

    close_the_question(how, tick, django_capture_on_commit_callbacks)

    assert FlowRun.objects.get().status == FlowRun.Status.CANCELLED
    assert Conversation.objects.get().needs_attention is True
    assert run("whatsapp_inbox.conversation.count_awaiting_reply", {}).count == 1


def test_whom_a_person_answered_before_the_no_is_not_marked(gateway, tick, django_capture_on_commit_callbacks):
    told_to_wait(gateway, tick)
    echo()
    close_the_question("no", tick, django_capture_on_commit_callbacks)
    assert Conversation.objects.get().needs_attention is False


@pytest.mark.parametrize("how", ["fails", "says nothing"])
def test_after_your_yes_an_answer_that_does_not_come_is_an_apology_also_while_a_person_has_it(
    gateway, tick, django_capture_on_commit_callbacks, how
):
    told_to_wait(gateway, tick)
    echo()
    if how == "fails":
        fails(gateway)
    else:
        gateway.reply(CHAT, json=said(""))

    answer_yes(django_capture_on_commit_callbacks)
    tick()

    assert Reservation.objects.count() == 1
    assert outbound()[-1] == SORRY
    assert Conversation.objects.get().needs_attention is True
