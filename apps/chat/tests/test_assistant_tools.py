"""The Chat through the assistant: it reads the conversations and brings their files, and each write waits for the
person's yes to a card that says whose conversation it is and what will be done. The customer's email stays hidden from
whoever does not see the customers' contact details, and the words of a refusal reach the model."""

import base64
import dataclasses
import json
import uuid

import pytest
from live.context import OperationContext
from live.operations import get

from apps.chat.models import BlockedEmail, Conversation, Message
from apps.customer.models import Customer
from base import assistant
from base.tests.assistant_context import asked
from base.tests.assistant_context import turn as turn_of_the_chat
from base.tests.test_assistant_yes_for_its_card import (
    no_card_but_the_model_hears,
    the_model_hears,
    turn_as,
    yes_to_its_card,
)
from base.tests.test_services_assistant import call

from .conftest import HOST, HUB_DB, conversation, ctx_for, photo_in_store, run, written

pytestmark = HUB_DB

EMAIL = "raul.garcia@correo.example"
ANSWER = "Abrimos a las nueve.\nTe esperamos mañana con la carta de vinos nueva."
SEND = "chat.message.send"
#: Each write on a conversation with what else the model sends, and the risk its card says.
WRITES = [
    (SEND, {"text": ANSWER, "client_key": str(uuid.uuid4())}, "high"),
    ("chat.conversation.read", {}, "normal"),
    ("chat.conversation.set_status", {"status": "closed"}, "high"),
    ("chat.conversation.block", {}, "high"),
    ("chat.conversation.unblock", {}, "high"),
]


@pytest.fixture
def raul() -> Conversation:
    card = Customer.objects.get(pk=run("customer.customer.create", {"name": "Raúl García", "email": EMAIL}).id)
    chat = conversation(EMAIL, customer=card, last_message_preview="¿A qué hora abrís?")
    written(chat, "¿A qué hora abrís?")
    return chat


def employee(contact: bool = True, language: str = "es") -> OperationContext:
    person = ctx_for("hub_employee", language=language)
    hidden = set() if contact else {"base.view_customer_contact"}
    return dataclasses.replace(person, permissions=frozenset({*person.permissions, "base.view_home"} - hidden))


def heard(ctx: OperationContext, name: str, **arguments) -> dict:
    """What the model reads of the tool ``name`` run for ``ctx``'s person."""
    [content] = [said["content"] for said in turn_as(ctx, call(name, arguments))["append"]]
    return json.loads(content)


def shown(plan: dict) -> list[tuple[str, str, object]]:
    return [(field["name"], field["label"], field["value"]) for field in plan["confirm"]["fields"]]


# Reading


def test_the_model_reads_the_conversations_and_what_the_customer_wrote(raul):
    person = employee()
    assert [row["display_name"] for row in heard(person, "chat.conversation.list")["rows"]] == ["Raúl García"]
    said = heard(person, "chat.message.list", conversation="Raúl")["messages"]
    assert [(message["author"], message["text"]) for message in said] == [("Cliente", "¿A qué hora abrís?")]


def test_whoever_does_not_see_the_contact_details_hears_no_email_of_a_customer(raul):
    conversation("luis.perez@correo.example", unread_since=raul.last_message_at)
    written(Conversation.objects.get(email__startswith="luis"), "Hola")
    reads = [
        ("chat.conversation.list", {}),
        ("chat.conversation.get", {"conversation": "Raúl"}),
        ("chat.conversation.notices", {}),
        ("chat.message.list", {"conversation": "Raúl"}),
    ]
    for name, arguments in reads:
        told = json.dumps(heard(employee(contact=False), name, **arguments))
        assert "raul.garcia" not in told and "luis.perez" not in told, name
    # Positive control: whoever sees them does.
    assert EMAIL in json.dumps(heard(employee(), "chat.conversation.list"))


def test_no_card_shows_the_email_to_whoever_does_not_see_the_contact_details():
    chat = conversation("luis.perez@correo.example")
    for name, extra, _risk in WRITES:
        plan = turn_as(employee(contact=False), call(name, {"conversation_id": str(chat.id), **extra}))
        assert shown(plan)[0][2] == "l•••@correo.example", name
        assert "luis.perez" not in json.dumps(plan["confirm"]), name


@pytest.mark.usefixtures("hub_files")
def test_a_file_of_a_message_is_handed_to_the_person_and_the_model_hears_its_name(raul):
    photo_in_store(raul)
    [file] = [file for message in raul.messages.all() for file in message.attachments.all()]

    plan = turn_as(employee(), call("chat.attachment.get", {"conversation": "Raúl", "attachment_id": str(file.id)}))

    content = base64.b64encode(b"JPG").decode()
    [ran] = plan["executed"]
    assert ran["file"] == {"filename": "color.jpg", "content_type": "image/jpeg", "content": content}
    assert content not in plan["append"][0]["content"]
    assert "color.jpg" in plan["append"][0]["content"]


def test_the_qr_of_the_page_is_handed_to_the_person():
    plan = turn_as(ctx_for("hub_owner"), call("chat.page.qr", {"format": "svg"}))
    [ran] = plan["executed"]
    assert (ran["file"]["filename"], ran["file"]["content_type"]) == (f"chat-qr-{HOST.split('.')[0]}.svg", "image/svg+xml")
    assert ran["file"]["content"] not in plan["append"][0]["content"]


# Writing


@pytest.mark.parametrize(("name", "extra", "risk"), WRITES, ids=[write for write, _, _ in WRITES])
@pytest.mark.parametrize(("language", "title"), [("en", "Conversation"), ("es", "Conversación")])
def test_each_write_draws_a_card_naming_the_customer_by_their_name_or_their_id(raul, name, extra, risk, language, title):
    for said in ({"conversation": "raul"}, {"conversation_id": str(raul.id)}):
        plan = turn_as(employee(language=language), call(name, {**said, **extra}))
        assert (plan["confirm"]["operation"], plan["confirm"]["risk"]) == (name, risk)
        assert shown(plan)[0][1:] == (title, "Raúl García")
        assert str(raul.id) not in json.dumps(plan["confirm"])


def test_the_card_of_an_answer_says_who_it_goes_to_and_the_whole_text_and_nothing_goes_out_yet(raul):
    plan = turn_as(employee(), call(SEND, {"conversation": "Raúl", "text": ANSWER, "client_key": str(uuid.uuid4())}))
    assert [value for _name, _label, value in shown(plan)] == ["Raúl García", ANSWER]
    assert not Message.objects.filter(author="team").exists()


def test_the_yes_sends_the_answer(raul):
    done = yes_to_its_card(employee(), SEND, {"conversation": "Raúl", "text": ANSWER, "client_key": str(uuid.uuid4())})
    assert [step["outcome"] for step in done["executed"]] == ["ok"]
    assert [message.text for message in raul.messages.filter(author="team")] == [ANSWER]


def test_the_yes_blocks_the_customer(raul):
    done = yes_to_its_card(employee(), "chat.conversation.block", {"conversation": "Raúl"})
    assert [step["outcome"] for step in done["executed"]] == ["ok"]
    assert BlockedEmail.objects.get().email == EMAIL


@pytest.mark.usefixtures("hub_files")
def test_an_answer_carries_the_file_the_person_attached_in_the_assistants_chat(raul):
    pdf = base64.b64encode(b"%PDF-1.7 precios").decode()
    file = {"name": "precios.pdf", "content_type": "application/pdf", "data": "precios.pdf"}
    arguments = {"conversation": "Raúl", "text": "", "attachments": [file], "client_key": str(uuid.uuid4())}
    waiting = call(SEND, arguments)
    part = {"type": "input_file", "filename": "precios.pdf", "mime_type": "application/pdf", "data": pdf}
    messages = [{"role": "user", "content": [{"type": "text", "text": "mándaselo a Raúl"}, part]}, asked(waiting)]

    drawn = turn_of_the_chat(employee(), messages, [waiting])

    [files] = [field for field in drawn["confirm"]["fields"] if field["name"] == "attachments"]
    assert (files["named"], files["value"]) == (True, ["precios.pdf"])
    decision = {"call_id": waiting["call_id"], "accepted": True, "typed": drawn["confirm"]["confirm_word"]}
    turn_of_the_chat(employee(), messages, drawn["pending"], decision=decision)
    [sent] = Message.objects.get(author="team").attachments.all()
    assert (sent.name, sent.size) == ("precios.pdf", len(b"%PDF-1.7 precios"))


@pytest.mark.parametrize(("name", "extra", "risk"), WRITES, ids=[write for write, _, _ in WRITES])
def test_words_that_name_no_conversation_or_several_draw_no_card(raul, name, extra, risk):
    plan = turn_as(employee(), call(name, {"conversation": "Marta", **extra}))
    no_card_but_the_model_hears(plan, "chat.conversation_not_found")
    conversation("raul.otro@correo.example")
    plan = turn_as(employee(), call(name, {"conversation": "raul", **extra}))
    no_card_but_the_model_hears(plan, "chat.conversation_ambiguous")


def test_a_fourth_answer_in_a_row_draws_no_card_and_the_model_hears_why_in_words(raul):
    Conversation.objects.filter(pk=raul.pk).update(replies_in_a_row=3)
    plan = turn_as(employee(), call(SEND, {"conversation": "Raúl", "text": "¿Sigues ahí?", "client_key": str(uuid.uuid4())}))
    no_card_but_the_model_hears(plan, "chat.reply_limit")
    assert "3" in the_model_hears(plan)["message"] and "cliente conteste" in the_model_hears(plan)["message"]


def test_the_model_hears_who_wrote_each_message_as_its_screen_says_it(raul):
    written(raul, "Sí", "team", "Laura")
    said = heard(employee(), "chat.message.list", conversation="Raúl")["messages"]
    assert [(message["author"], message["author_name"]) for message in said] == [("Cliente", ""), ("Equipo", "Laura")]


def test_the_yes_repeated_after_its_answer_came_out_the_third_answers_the_one_kept(raul):
    """The panel sends the yes again when its answer was lost: the limit does not say the message did not go out."""
    Conversation.objects.filter(pk=raul.pk).update(replies_in_a_row=2)
    arguments = {"conversation": "Raúl", "text": ANSWER, "client_key": str(uuid.uuid4())}
    done = yes_to_its_card(
        employee(),
        SEND,
        arguments,
        meanwhile=lambda: get(SEND)(employee(), get(SEND).input.model_validate(arguments)),
    )
    assert [step["outcome"] for step in done["executed"]] == ["ok"]
    assert raul.messages.filter(author="team").count() == 1


def test_the_card_of_the_settings_says_each_one_as_its_screen_does():
    plan = turn_as(
        ctx_for("hub_owner", language="es"), call("chat.settings.update", {"open": False, "website_button": True})
    )
    assert shown(plan) == [
        ("open", "Abierta a los clientes", False),
        ("website_button", "Botón del chat en la web", True),
    ]
    assert (plan["confirm"]["risk"], plan["confirm"]["settings"]) == ("normal", True)


def test_an_employee_changes_no_settings_from_the_assistant():
    plan = turn_as(employee(), call("chat.settings.update", {"open": False}))
    assert plan["confirm"] is None
    assert "chat__settings__update" not in assistant.tools.catalog(employee())
