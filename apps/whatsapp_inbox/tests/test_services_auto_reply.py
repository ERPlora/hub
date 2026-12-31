"""The automatic reply keeps quiet in the conversations a person has (WHATSAPP_INBOX-F41): what pauses it, what does
not, what ends the pause, and what the automatic reply sends meanwhile."""

import datetime as dt

import pytest
from live.context import OperationContext
from live.errors import Conflict, PermissionDenied

from apps.inventory.models import Category, Product, ProductCategory
from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.tests.conftest import HUB_DB, NOW, A, connect, conv, ctx_for, events, ready, receive, run, send
from base.assistant import on_behalf

pytestmark = HUB_DB

HOUR = dt.timedelta(hours=1)
#: When the customer of ``ready`` wrote.
ASKED = NOW - dt.timedelta(minutes=10)
RESUME = "whatsapp_inbox.conversation.resume_auto_reply"


@pytest.fixture
def luis(make_user):
    return ctx_for("hub_admin", actor=make_user("luis"))


def paused(hours: float = 0) -> bool:
    return conv().auto_reply_paused(NOW + hours * HOUR)


def echo(wa_id: str = "wamid.echo", **fields) -> None:
    fields = {"direction": "outbound", "text": "Te llamo ahora", "contact_name": "", **fields}
    receive(wa_id, **fields)


def away(seconds: int = 3, wa_id: str = "wamid.away") -> None:
    """The phone's away message: its echo is a person's in everything but how soon it comes."""
    echo(wa_id, text="No estamos disponibles", sent_at=(ASKED + dt.timedelta(seconds=seconds)).isoformat())


def set_status(status: str, ctx=None) -> None:
    run("whatsapp_inbox.conversation.set_status", {"id": str(conv().id), "status": status}, ctx)


def answer(text: str = "¿Para cuántos?", **fields):
    return run("whatsapp_inbox.message.auto_reply", {"phone": "+34600111222", "text": text, **fields})


# ── What pauses it ───────────────────────────────────────────────────────────────────────────────────


def test_a_person_who_writes_from_the_inbox_pauses_it_for_four_hours(luis):
    conversation = ready()
    assert not paused()
    send({"id": str(conversation.id), "text": "Hola, soy Luis"}, luis)
    assert paused() and paused(3.9)
    assert not paused(4)


def test_each_message_of_the_team_counts_the_four_hours_again(luis, fixed_clock, monkeypatch):
    conversation = ready()
    send({"id": str(conversation.id), "text": "Hola, soy Luis"}, luis)
    monkeypatch.setattr(fixed_clock, "now", lambda: NOW + 3 * HOUR)
    send({"id": str(conversation.id), "text": "¿Sigues ahí?"}, luis)
    assert paused(6.9)


def test_what_is_written_from_the_phone_pauses_it(luis):
    ready()
    echo()
    assert paused(3.9)
    assert not paused(4)


@pytest.mark.parametrize("fields", [{"source": "history"}, {"type": "reaction", "text": "👍"}])
def test_an_old_chat_or_a_reaction_of_the_phone_does_not_pause_it(fields):
    ready()
    echo(**fields)
    assert not paused()


@pytest.mark.parametrize("seconds", [0, 15])
def test_the_away_message_of_the_phone_does_not_pause_it_and_the_answer_goes(seconds):
    ready()
    away(seconds)
    assert not paused()
    assert Message.objects.get(wa_message_id="wamid.away").origin == "phone_app"
    assert answer("Sí, hoy abrimos").sent is True


def test_what_leaves_the_phone_once_there_was_time_to_read_and_write_pauses_it():
    ready()
    away(16)
    assert paused()
    assert answer().sent is False


def test_the_away_message_is_told_from_a_person_s_by_the_message_it_follows_also_when_she_wrote_again():
    ready()
    receive("wamid.IN2", text="¿Hola?", sent_at=(ASKED + dt.timedelta(seconds=5)).isoformat())
    away(3)
    assert not paused()


def test_what_the_phone_writes_soon_after_a_reaction_or_an_old_chat_is_a_person_s():
    ready()
    soon = (NOW - dt.timedelta(seconds=5)).isoformat()
    receive("wamid.R", type="reaction", text="👍", sent_at=soon)
    receive("wamid.H", source="history", sent_at=soon)
    echo()
    assert paused()


def test_the_away_message_is_no_answer_she_still_waits_and_needs_attention():
    ready()
    Conversation.objects.update(needs_attention=True)
    away()
    row = conv()
    assert row.needs_attention is True
    assert (row.last_message_direction, row.last_message_at) == ("inbound", ASKED)
    assert run("whatsapp_inbox.conversation.count_awaiting_reply", {}).count == 1


def test_a_quick_message_of_whoever_has_the_conversation_is_their_answer_and_does_not_lengthen_the_pause(luis):
    conversation = ready()
    run("whatsapp_inbox.conversation.assign", {"id": str(conversation.id), "assignee": "me"}, luis)
    receive("wamid.IN2", text="¡Gracias!", sent_at=(NOW + HOUR).isoformat())
    echo(text="A ti", sent_at=(NOW + HOUR + dt.timedelta(seconds=4)).isoformat())
    assert (conv().last_message_preview, conv().last_message_direction) == ("A ti", "outbound")
    assert paused(3.9)
    assert not paused(4)


def test_a_person_who_assigns_it_pauses_it_and_who_unassigns_it_does_not(luis, make_user):
    conversation = ready()
    run("whatsapp_inbox.conversation.assign", {"id": str(conversation.id), "assignee": "me"}, luis)
    assert paused(3.9)
    run(RESUME, {"id": str(conversation.id)}, luis)
    run("whatsapp_inbox.conversation.assign", {"id": str(conversation.id), "unassign": True}, luis)
    assert not paused()


def test_what_an_automation_sends_or_assigns_does_not_pause_it(make_user):
    conversation = ready()
    luis = make_user("luis")
    robot = OperationContext(scope=A, actor="flow_run:0199e000-0000-7000-8000-000000000001", permissions=frozenset({"*"}))
    send({"id": str(conversation.id), "text": "Tu pedido está listo"}, robot)
    run("whatsapp_inbox.message.notify", {"phone": "+34600111222", "text": "Confirmada"}, robot)
    run("whatsapp_inbox.conversation.assign", {"id": str(conversation.id), "assignee_id": str(luis.person.pk)}, robot)
    answer()
    assert not paused()


def test_what_the_assistant_sends_because_a_person_asks_is_theirs_and_pauses_it(luis):
    conversation = ready()
    with on_behalf.running():
        send({"id": str(conversation.id), "text": "Tu pedido está listo"}, luis)
    assert paused()


def test_it_is_paused_in_that_conversation_only(luis):
    conversation = ready()
    receive("wamid.other", "34600999999")
    send({"id": str(conversation.id), "text": "Hola, soy Luis"}, luis)
    assert not Conversation.objects.get(phone="+34600999999").auto_reply_paused(NOW)


# ── What the event says of it: the automatic replies start only when it is not paused ────────────────


def test_the_received_event_says_whether_a_person_has_the_conversation(luis):
    conversation = ready()
    send({"id": str(conversation.id), "text": "Hola, soy Luis"}, luis)
    receive("wamid.2", text="Somos 4")
    assert [event["auto_reply_paused"] for event in events("whatsapp_inbox.message.received")] == [False, True]


# ── What ends the pause ──────────────────────────────────────────────────────────────────────────────


def test_closing_the_conversation_ends_the_pause_and_the_customer_who_writes_again_is_answered(luis):
    conversation = ready()
    send({"id": str(conversation.id), "text": "Hola, soy Luis"}, luis)
    set_status("pending", luis)
    assert paused()
    set_status("closed", luis)
    assert not paused()
    receive("wamid.2", text="Otra cosa")
    assert events("whatsapp_inbox.message.received")[-1]["auto_reply_paused"] is False


def test_it_is_resumed_by_hand_once(luis):
    conversation = ready()
    send({"id": str(conversation.id), "text": "Hola, soy Luis"}, luis)
    out = run(RESUME, {"id": str(conversation.id)}, ctx_for("hub_employee"))
    run(RESUME, {"id": str(conversation.id)}, ctx_for("hub_employee"))
    assert out.id == conversation.id
    assert not paused()
    assert events("whatsapp_inbox.conversation.auto_reply_resumed") == [{"id": str(conversation.id)}]


def test_resuming_it_needs_whoever_may_answer():
    conversation = ready()
    with pytest.raises(PermissionDenied):
        run(RESUME, {"id": str(conversation.id)}, ctx_for("hub_viewer_without_inbox"))


# ── What the automatic reply sends ───────────────────────────────────────────────────────────────────


def outbound() -> list[str]:
    return list(Message.objects.filter(direction="outbound", origin="hub").order_by("created_at", "id").values_list("body", flat=True))


def test_the_automatic_reply_is_sent_while_nobody_has_the_conversation():
    ready()
    out = answer()
    assert out.sent is True
    assert out.message_id == Message.objects.get(direction="outbound").id
    assert outbound() == ["¿Para cuántos?"]


def test_a_person_who_steps_in_while_it_was_being_written_silences_it():
    ready()
    echo()
    out = answer()
    assert (out.sent, out.message_id) == (False, None)
    assert outbound() == []


def test_the_answer_to_an_approved_change_is_sent_also_while_it_is_paused():
    ready()
    echo()
    assert answer("¡Listo! Mesa reservada.", after_yes=True).sent is True
    assert outbound() == ["¡Listo! Mesa reservada."]


def test_it_never_opens_a_conversation():
    connect()
    with pytest.raises(Conflict) as refused:
        answer()
    assert refused.value.code == "whatsapp_inbox.no_conversation"


# ── The menu, after the message (WHATSAPP_INBOX-F44) ─────────────────────────────────────────────────


@pytest.fixture
def menu(db):
    for order, (part, dish, price) in enumerate([("Tapas", "Croquetas", 850), ("Postres", "Tarta", 600)]):
        category = Category.objects.create(name=part, slug=part.lower(), order=order)
        product = Product.objects.create(name=dish, sku=dish.upper(), price=price)
        ProductCategory.objects.create(product=product, category=category)


def test_the_menu_goes_after_the_message_in_messages_of_its_own(menu):
    ready()
    out = answer("Aquí tienes la carta.", catalog="all")
    assert outbound() == ["Aquí tienes la carta.", "*Tapas*\nCroquetas — €8.50", "*Postres*\nTarta — €6.00"]
    assert out.message_id == Message.objects.get(body="Aquí tienes la carta.").id
    assert [event["id"] for event in events("whatsapp_inbox.message.sent")] == [
        str(pk) for pk in Message.objects.filter(direction="outbound").order_by("id").values_list("id", flat=True)
    ]


def test_only_the_part_of_the_menu_they_ask_for_goes(menu):
    ready()
    answer("Estos son.", catalog="Postres")
    assert outbound() == ["Estos son.", "*Postres*\nTarta — €6.00"]


ABOVE = "You have it a little further up, in this same chat."


def test_the_menu_asked_for_again_is_not_sent_again_but_pointed_at(menu):
    ready()
    answer("Aquí tienes la carta.", catalog="all")
    sent = outbound()
    for _ in range(2):
        answer("Claro.", catalog="all")
    assert outbound() == [*sent, "Claro.", ABOVE, "Claro.", ABOVE]


def test_a_part_of_the_menu_goes_again_on_its_own(menu):
    ready()
    answer("Aquí tienes la carta.", catalog="all")
    answer("Estos son.", catalog="Postres")
    assert outbound()[-2:] == ["Estos son.", "*Postres*\nTarta — €6.00"]


@pytest.mark.parametrize("change", ["an hour later", "a new price", "it did not arrive"])
def test_the_menu_goes_again_when_the_one_above_is_no_use(menu, change):
    ready()
    answer("Aquí tienes la carta.", catalog="all")
    if change == "an hour later":
        Message.objects.update(sent_at=NOW - dt.timedelta(minutes=61))
    elif change == "a new price":
        Product.objects.filter(name="Tarta").update(price=700)
    else:
        Message.objects.filter(body__startswith="*Postres*").update(status="failed")
    answer("Claro.", catalog="all")
    assert len(outbound()) == 6 and outbound()[-1].startswith("*Postres*")


def test_nothing_of_the_menu_goes_while_a_person_has_the_conversation(menu):
    ready()
    echo()
    assert answer(catalog="all").sent is False
    assert outbound() == []


def test_outside_her_24_hours_neither_the_message_nor_the_menu_goes(menu, fixed_clock, monkeypatch):
    ready()
    monkeypatch.setattr(fixed_clock, "now", lambda: NOW + 25 * HOUR)
    with pytest.raises(Conflict) as refused:
        answer(catalog="all")
    assert refused.value.code == "whatsapp_inbox.window_closed"
    assert outbound() == []


# ── Who was told to wait and got no answer ───────────────────────────────────────────────────────────


def unanswered() -> bool:
    return run("whatsapp_inbox.conversation.flag_unanswered", {"id": str(conv().id)}).flagged


def test_who_was_told_to_wait_and_then_got_no_answer_needs_attention():
    ready()
    answer("Lo consulto y te confirmo enseguida.")
    assert unanswered() is True
    assert conv().needs_attention is True
    assert events("whatsapp_inbox.conversation.flagged") == [{"id": str(conv().id)}]


@pytest.mark.parametrize("person", ["inbox", "phone"])
def test_whom_a_person_answered_after_the_notice_does_not_need_attention(luis, person):
    conversation = ready()
    answer("Lo consulto y te confirmo enseguida.")
    if person == "inbox":
        send({"id": str(conversation.id), "text": "No nos queda sitio, lo siento"}, luis)
    else:
        echo()
    assert unanswered() is False
    assert conv().needs_attention is False


def test_whom_only_the_away_message_answered_after_the_notice_needs_attention():
    ready()
    answer("Lo consulto y te confirmo enseguida.")
    away()
    assert unanswered() is True


def test_whom_whoever_has_the_conversation_answers_quickly_does_not_need_attention(luis):
    conversation = ready()
    answer("Lo consulto y te confirmo enseguida.")
    run("whatsapp_inbox.conversation.assign", {"id": str(conversation.id), "assignee": "me"}, luis)
    away()
    assert unanswered() is False


def test_a_person_s_answer_that_did_not_arrive_is_no_answer(luis):
    conversation = ready()
    answer("Lo consulto y te confirmo enseguida.")
    out = send({"id": str(conversation.id), "text": "No nos queda sitio"}, luis)
    Message.objects.filter(pk=out.id).update(status="failed")
    assert unanswered() is True
