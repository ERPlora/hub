"""The agent answers what a customer writes (WHATSAPP_INBOX-F20, F41, F43), end to end through the worker's real relay and
erplora.com's doors (``agent_talk``)."""

import datetime as dt
from contextlib import nullcontext

import pytest
from django.utils import timezone

from apps.agent import gateway as doors
from apps.reservation.models import Reservation
from apps.whatsapp_inbox.models.agent import AgentTurn
from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.models.settings import Settings
from apps.whatsapp_inbox.services import agent_turns
from apps.whatsapp_inbox.tests.agent_talk import (
    CHAT,
    LUCIA,
    SEND,
    SORRY,
    THANKS,
    a_table,
    door_takes,
    lucia,
    needs_attention,
    outbound,
    remove_the_agent,
    restaurant,
    told,
    writes,
)
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, NOW, A, connect, ctx_for, receive, run, send, system
from base.assistant import on_behalf
from base.tests.agent_turns import offered, put_to_work, said, wants, words

pytestmark = HUB_DB_COMMITTED


def quota_spent(gateway) -> None:
    gateway.reply(CHAT, status=429, json={"error": {"code": "agent.quota_exceeded", "message": "x", "retriable": False}})


# ── It answers ──────────────────────────────────────────────────────────────────────────────────────────────────


def test_it_thanks_whoever_starts_and_sends_the_agent_s_answer(gateway, tick):
    connect()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=said("Abrimos a las 9."))
    writes("¿A qué hora abrís?")

    tick()

    assert outbound() == [THANKS, "Abrimos a las 9."]
    [asked] = gateway.sent(CHAT)
    assert "] Customer: ¿A qué hora abrís?\n———\n" in told(asked) and LUCIA in told(asked)
    assert not needs_attention()


def test_with_the_conversation_under_way_it_is_told_what_was_said_and_thanks_nobody(gateway, tick):
    connect()
    door_takes(gateway, 3)
    gateway.reply(CHAT, json=said("¿Para cuántos?"))
    gateway.reply(CHAT, json=said("Perfecto."))
    writes("Quiero mesa", 1)
    tick()
    writes("Para dos", 2)

    tick()

    assert outbound() == [THANKS, "¿Para cuántos?", "Perfecto."]
    history = told(gateway.sent(CHAT)[1]).split("\n———\n")[3]
    assert "Customer: Quiero mesa" in history and "Business: ¿Para cuántos?" in history
    assert "Para dos" not in history


def test_it_hears_only_of_the_operations_of_the_conversation(gateway, tick):
    connect()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=said("Hola"))
    writes("Hola")

    tick()

    names = offered(gateway.sent(CHAT)[0])
    assert {"reservation.reservation.create", "appointment.appointment.cancel", "sales_order.order.usual"} <= set(names)
    assert not [name for name in names if name.split(".")[0] not in ("appointment", "reservation", "sales_order")]


@pytest.mark.parametrize(
    "fields",
    [
        {"direction": "outbound", "text": "Te llamo ahora", "contact_name": ""},
        {"source": "history"},
        {"type": "image", "text": "", "media": {"url": "https://erplora.com/m/1", "mime_type": "image/jpeg"}},
    ],
    ids=["echo", "old_chat", "photo"],
)
def test_an_echo_an_old_chat_or_a_photo_without_text_gets_no_answer(gateway, tick, fields):
    connect()
    body = {"contact_name": "Lucía", "text": "Hola", "sent_at": NOW.isoformat(), **fields}
    receive("wamid.IN", "34600111222", **body)

    tick()

    assert gateway.sent(CHAT) == [] and gateway.sent(SEND) == []


def test_a_business_that_turned_it_off_answers_by_hand(gateway, tick):
    connect()
    run("whatsapp_inbox.settings.update", {"auto_reply": False}, ctx_for("hub_owner"))
    writes("Hola")

    tick()

    assert gateway.sent(CHAT) == [] and outbound() == []
    assert Settings.objects.get().auto_reply is False
    assert not needs_attention()


# ── It cannot ───────────────────────────────────────────────────────────────────────────────────────────────────


def take_the_agent_away(business, why: str) -> None:
    if why == "plan":
        put_to_work(business, replies=0)
    else:
        remove_the_agent()


@pytest.mark.parametrize("why", ["plan", "removed"])
def test_without_the_agent_the_customer_gets_nothing_and_the_team_answers(gateway, tick, in_business_a, why):
    connect()
    take_the_agent_away(in_business_a, why)
    door_takes(gateway, 1)
    writes("Hola")

    tick()

    assert outbound() == [] and gateway.sent(CHAT) == [] and gateway.sent(SEND) == []
    assert not needs_attention()
    waits = run("whatsapp_inbox.conversation.count_awaiting_reply", {}, ctx_for("hub_owner"))
    assert waits.count == 1  # as any message nobody has answered


@pytest.mark.parametrize("why", ["plan", "removed"])
def test_what_waited_when_the_agent_was_taken_away_ends_in_silence(gateway, in_business_a, why):
    connect()
    writes("Hola")
    conversation = _heard()
    take_the_agent_away(in_business_a, why)
    door_takes(gateway, 1)

    agent_turns.attend(A, conversation.id)

    assert outbound() == [] and not needs_attention()
    AgentTurn.objects.update(updated_at=timezone.now() - dt.timedelta(hours=1))
    assert system("whatsapp_inbox.agent_turn.resume").count == 0


@pytest.mark.parametrize("code", ["agent.not_included", "agent.not_in_plan", "agent.not_assigned"])
def test_a_plan_that_turns_out_without_the_agent_leaves_no_apology(gateway, tick, code):
    """erplora.com counts the plan: it may have changed since its last photo."""
    connect()
    door_takes(gateway, 2)
    gateway.reply(CHAT, status=403, json={"error": {"code": code, "message": "x", "retriable": False}})
    writes("Hola")

    tick()

    assert outbound() == [THANKS] and not needs_attention()


def test_an_agent_that_fails_leaves_the_apology(gateway, tick):
    connect()
    door_takes(gateway, 2)
    gateway.reply(CHAT, status=404, json={})
    writes("Hola")

    tick()

    assert outbound() == [THANKS, SORRY] and needs_attention()


def test_removed_from_automations_it_still_answers_here(gateway, tick):
    connect()
    remove_the_agent("flow")
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=said("Abrimos a las 9."))
    writes("¿A qué hora abrís?")

    tick()

    assert outbound() == [THANKS, "Abrimos a las 9."]


@pytest.mark.parametrize("level", ["normal", "deep"])
def test_with_its_replies_spent_they_get_the_apology_and_it_keeps_quiet_there(gateway, tick, level):
    connect()
    run("agent.settings.update", {"level": level}, ctx_for("hub_owner"))
    door_takes(gateway, 2)
    quota_spent(gateway)
    writes("Hola", 1)
    tick()
    assert outbound() == [THANKS, SORRY] and needs_attention()

    writes("¿Hola?", 2)
    tick()

    assert outbound() == [THANKS, SORRY]
    assert [asked.body["level"] for asked in gateway.sent(CHAT)] == [level]  # never a normal answer instead of a deep one


@pytest.mark.parametrize("empty", [said(""), words("")])
def test_an_agent_that_says_nothing_leaves_the_apology(gateway, tick, empty):
    connect()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=empty)
    writes("Hola")

    tick()

    assert outbound() == [THANKS, SORRY] and needs_attention()


def test_what_it_does_not_know_it_says_and_leaves_to_the_team(gateway, tick):
    connect()
    door_takes(gateway, 3)
    gateway.reply(CHAT, json=said("No lo sé: te contestará alguien del equipo.", for_the_team="Terraza"))
    writes("¿Tenéis terraza?", 1)
    tick()
    assert needs_attention()
    writes("Vale", 2)
    tick()

    assert outbound() == [THANKS, "No lo sé: te contestará alguien del equipo."]
    assert len(gateway.sent(CHAT)) == 1


def test_when_the_number_cannot_send_the_conversation_needs_attention_and_nothing_is_spent(gateway, tick):
    writes("Hola")

    tick()

    assert needs_attention() and outbound() == [] and gateway.sent(CHAT) == []


# ── A person of the team ────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("person", ["inbox", "assistant", "phone", "assigned"])
def test_once_a_person_has_the_conversation_it_keeps_quiet_in_it(gateway, tick, make_user, person):
    connect()
    door_takes(gateway, 3)
    gateway.reply(CHAT, json=said("¿Para qué día?"))
    writes("Quiero una mesa", 1)
    tick()
    conversation = Conversation.objects.get()
    luis = ctx_for("hub_admin", actor=make_user("luis"))
    if person in ("inbox", "assistant"):
        with on_behalf.running() if person == "assistant" else nullcontext():
            send({"id": str(conversation.id), "text": "Hola Lucía, soy Luis"}, luis)
    elif person == "phone":
        later = (NOW + dt.timedelta(minutes=1)).isoformat()
        receive("wamid.ECHO", "34600111222", direction="outbound", text="Soy Luis", contact_name="", sent_at=later)
    else:
        run("whatsapp_inbox.conversation.assign", {"id": str(conversation.id), "assignee": "me"}, luis)
    before = outbound()

    writes("El sábado a las 21", 2)
    tick()

    assert outbound() == before and len(gateway.sent(CHAT)) == 1


def test_a_person_who_steps_in_while_it_thinks_is_the_only_voice(gateway, tick, monkeypatch, make_user):
    restaurant()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=a_table())
    luis, asked = ctx_for("hub_admin", actor=make_user("luis")), doors.turn

    def and_meanwhile_luis_writes(*args, **kwargs):
        answer = asked(*args, **kwargs)
        send({"id": str(Conversation.objects.get().id), "text": "Hola Lucía, soy Luis"}, luis)
        return answer

    monkeypatch.setattr(doors, "turn", and_meanwhile_luis_writes)
    writes("Mesa para 4 el sábado a las 21")

    tick()

    assert outbound() == [THANKS, "Hola Lucía, soy Luis"]
    assert Reservation.objects.count() == 0  # what it wanted then is not done either
    assert len(gateway.sent(CHAT)) == 1


def test_the_away_message_of_the_phone_while_it_thinks_does_not_lose_its_answer(gateway, tick, monkeypatch):
    connect()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=said("Sí, hoy abrimos a las 20:00."))
    asked = doors.turn

    def and_meanwhile_the_phone_says_it_is_away(*args, **kwargs):
        soon = (NOW + dt.timedelta(seconds=3)).isoformat()
        receive("wamid.AWAY", "34600111222", direction="outbound", text="No estamos", contact_name="", sent_at=soon)
        return asked(*args, **kwargs)

    monkeypatch.setattr(doors, "turn", and_meanwhile_the_phone_says_it_is_away)
    writes("¿Abrís hoy?")

    tick()

    assert outbound()[-1] == "Sí, hoy abrimos a las 20:00."


def test_resumed_it_answers_the_next_message_and_not_what_came_meanwhile(gateway, tick, make_user):
    connect()
    door_takes(gateway, 4)
    gateway.reply(CHAT, json=said("Hola"))
    writes("Hola", 1)
    tick()
    conversation = {"id": str(Conversation.objects.get().id)}
    send({**conversation, "text": "Soy Luis"}, ctx_for("hub_admin", actor=make_user("luis")))
    writes("Vale", 2)
    tick()
    run("whatsapp_inbox.conversation.resume_auto_reply", conversation)
    tick()
    assert len(gateway.sent(CHAT)) == 1
    gateway.reply(CHAT, json=said("¿Cuántos sois?"))
    writes("Una mesa", 3)

    tick()

    assert "Business: Soy Luis" in told(gateway.sent(CHAT)[-1])
    assert outbound()[-1] == "¿Cuántos sois?"


# ── One turn at a time ──────────────────────────────────────────────────────────────────────────────────────────


def test_a_message_that_arrives_while_it_answers_waits_its_turn_and_hears_that_answer(gateway, tick, monkeypatch):
    connect()
    door_takes(gateway, 3)
    gateway.reply(CHAT, json=said("¿Para qué día?"))
    gateway.reply(CHAT, json=said("Apuntado: el sábado."))
    asked, running = doors.turn, []

    def and_meanwhile_she_writes_again(*args, **kwargs):
        running.append(Message.objects.filter(direction="inbound").count())
        if len(running) == 1:
            writes("El sábado", 2)
            message = Message.objects.filter(direction="inbound").latest("created_at")
            heard = {"id": str(message.id)}
            system("whatsapp_inbox.agent_turn.hear", heard)  # its COMMIT hands it over at once: the turn is taken
            assert len(running) == 1
        return asked(*args, **kwargs)

    monkeypatch.setattr(doors, "turn", and_meanwhile_she_writes_again)
    writes("Quiero una mesa", 1)

    tick()

    assert outbound() == [THANKS, "¿Para qué día?", "Apuntado: el sábado."]
    history = told(gateway.sent(CHAT)[1]).split("\n———\n")[3]
    assert "Business: ¿Para qué día?" not in history  # it went out after she wrote again
    assert "Customer: Quiero una mesa" in history


def test_two_messages_before_it_answers_get_one_answer_that_hears_both(gateway, tick):
    connect()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=said("Mesa para 2 el sábado."))
    writes("Quiero una mesa", 1)
    writes("Para 2 el sábado", 2)

    tick()

    assert len(gateway.sent(CHAT)) == 1
    asked = told(gateway.sent(CHAT)[0])
    assert "Customer: Quiero una mesa" in asked and "Customer: Para 2 el sábado" in asked
    assert outbound()[-1] == "Mesa para 2 el sábado."


def test_a_turn_somebody_holds_is_left_alone(gateway):
    connect()
    writes("Hola")
    message = Message.objects.get()
    held = timezone.now() + dt.timedelta(minutes=1)
    AgentTurn.objects.create(conversation=message.conversation, heard=message.id, lease_until=held)

    agent_turns.attend(A, message.conversation_id)

    assert gateway.sent(CHAT) == []


def test_a_turn_cut_half_way_goes_on_where_it_was_and_books_only_once(gateway, monkeypatch):
    restaurant()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=a_table())
    gateway.reply(CHAT, json=said("¡Listo!"))
    asked, turns = doors.turn, []

    def and_the_process_dies(*args, **kwargs):
        turns.append(1)
        if len(turns) == 2:
            raise RuntimeError("the worker stopped")
        return asked(*args, **kwargs)

    monkeypatch.setattr(doors, "turn", and_the_process_dies)
    writes("Mesa para 4 el sábado a las 21")
    with pytest.raises(RuntimeError):
        agent_turns.attend(A, _heard().id)
    assert outbound() == [THANKS] and Reservation.objects.count() == 1

    assert system("whatsapp_inbox.agent_turn.resume").count == 0  # its lease still runs
    AgentTurn.objects.update(lease_until=timezone.now())
    assert system("whatsapp_inbox.agent_turn.resume").count == 1

    assert outbound() == [THANKS, "¡Listo!"]
    assert Reservation.objects.count() == 1


def _heard() -> Conversation:
    """The conversation with its last message handed to the agent, which nobody has taken yet."""
    message = Message.objects.latest("created_at")
    AgentTurn.objects.create(conversation=message.conversation, heard=message.id)
    return message.conversation


def test_a_turn_that_never_ends_gives_up_with_the_apology(gateway):
    connect()
    door_takes(gateway, 1)
    writes("Hola")
    conversation = _heard()
    AgentTurn.objects.update(attempts=agent_turns.MOST_ATTEMPTS)

    agent_turns.attend(A, conversation.id)

    assert outbound() == [SORRY] and needs_attention()


def test_erasing_the_conversation_forgets_what_the_agent_kept(gateway):
    connect()
    writes("Hola")
    conversation = _heard()

    run("whatsapp_inbox.conversation.erase", {"id": str(conversation.id)}, ctx_for("hub_owner"))

    assert AgentTurn.objects.count() == 0


# ── Only for whoever writes ─────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("name", "data", "code"),
    [
        ("sale.sale.complete", {}, "not_available"),
        ("sales_order.order.deliver", {}, "not_available"),
        ("customer.customer.list", {}, "not_available"),
        ("reservation.reservation.list", {"guest_name": "Marta"}, "whatsapp_inbox.datum_not_taken"),
        ("reservation.reservation.list", {"guest_phone": "+34699999999"}, "whatsapp_inbox.only_this_customer"),
    ],
)
def test_charging_or_reading_another_customer_is_refused(gateway, tick, name, data, code):
    connect()
    lucia()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=wants(name, data))
    gateway.reply(CHAT, json=said("No puedo hacer eso."))
    writes("¿Qué mesa tiene Marta?")

    tick()

    assert f'"{code}"' in gateway.sent(CHAT)[1].body["messages"][-1]["content"]
    assert outbound()[-1] == "No puedo hacer eso."
