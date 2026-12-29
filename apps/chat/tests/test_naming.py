"""A conversation said in a person's words («reply to Raúl»), as the assistant hears it: by the name of the customer's
card or by their email, whole first and then any part of it. Words several conversations fit, or none, are refused, and
whoever does not see the customers' contact details finds none by an email."""

import uuid

import pytest
from live.errors import Conflict, NotFound
from pydantic import ValidationError

from apps.chat.models import Conversation
from apps.chat.schemas import ConversationRefIn
from apps.customer.models import Customer

from .conftest import HUB_DB, conversation, run, team, written

pytestmark = HUB_DB


def of_card(name: str, email: str) -> Conversation:
    card = Customer.objects.get(pk=run("customer.customer.create", {"name": name, "email": email}).id)
    return conversation(email, customer=card)


def found(said: str, ctx=None) -> uuid.UUID:
    return run("chat.conversation.get", {"conversation": said}, ctx or team()).id


def test_a_conversation_is_found_by_the_name_of_its_customers_card_as_people_say_it():
    raul = of_card("Raúl García", "raul@correo.example")
    of_card("Ana López", "ana@correo.example")
    assert {found(said) for said in ("Raúl García", " raul garcia ", "raúl", "García")} == {raul.id}


def test_a_name_said_whole_wins_over_the_ones_that_only_hold_it():
    ana = of_card("Ana", "ana@correo.example")
    of_card("Ana López", "ana.lopez@correo.example")
    of_card("Mariana", "mariana@correo.example")
    assert found("ana") == ana.id


def test_without_a_card_it_is_found_by_its_email_whole_or_in_part():
    carmen = conversation("carmen@correo.example")
    conversation("carmen@correo.example.org")
    assert found("CARMEN@correo.example") == carmen.id
    luis = conversation("luis@correo.example")
    assert found("luis") == luis.id


def test_whoever_does_not_see_the_contact_details_finds_no_conversation_by_its_email():
    conversation("carmen@correo.example")
    raul = of_card("Raúl García", "raul@correo.example")
    for said in ("carmen", "carmen@correo.example", "raul@correo.example"):
        with pytest.raises(NotFound):
            found(said, team(contact=False))
    assert found("Raúl", team(contact=False)) == raul.id


def test_the_name_of_a_deleted_card_finds_nothing():
    raul = of_card("Raúl García", "rg@correo.example")
    Customer.objects.filter(pk=raul.customer_id).update(deleted_at=raul.last_message_at)
    with pytest.raises(NotFound):
        found("Raúl")


def test_words_several_conversations_fit_are_refused_naming_them():
    of_card("Ana López", "ana@correo.example")
    of_card("Ana Ruiz", "ruiz@correo.example")
    with pytest.raises(Conflict) as refused:
        found("Ana")
    assert refused.value.code == "chat.conversation_ambiguous"
    assert "Ana López" in str(refused.value.message) and "Ana Ruiz" in str(refused.value.message)


def test_the_refusal_shows_no_email_to_whoever_does_not_see_the_contact_details():
    first, second = of_card("Ana", "ana@correo.example"), of_card("Ana", "ruiz@correo.example")
    assert first != second
    with pytest.raises(Conflict) as refused:
        found("Ana", team(contact=False))
    assert "@" not in str(refused.value.message)


def test_words_no_conversation_fits_are_refused_saying_them():
    conversation("carmen@correo.example")
    with pytest.raises(NotFound) as refused:
        found("Raúl")
    assert refused.value.code == "chat.conversation_not_found"
    assert "Raúl" in str(refused.value.message)


def test_the_id_wins_over_the_words_beside_it():
    raul, ana = of_card("Raúl", "raul@correo.example"), of_card("Ana", "ana@correo.example")
    named = run("chat.conversation.get", {"conversation_id": str(raul.id), "conversation": "Ana"}, team())
    assert (named.id, ana.id != raul.id) == (raul.id, True)


@pytest.mark.parametrize("said", [{}, {"conversation": "  "}])
def test_a_conversation_has_to_be_said(said):
    with pytest.raises(ValidationError) as error:
        ConversationRefIn.model_validate(said)
    assert [item["loc"] for item in error.value.errors()] == [("conversation",)]


def test_every_operation_of_the_team_takes_the_conversation_by_its_customers_name():
    raul = of_card("Raúl García", "raul@correo.example")
    written(raul, "¿Tenéis hueco?")
    said = {"conversation": "Raúl"}
    assert [m.text for m in run("chat.message.list", said, team()).messages] == ["¿Tenéis hueco?"]
    assert run("chat.conversation.read", said, team()).id == raul.id
    assert run("chat.conversation.set_status", {**said, "status": "closed"}, team()).status == "closed"
    assert run("chat.conversation.block", said, team()).blocked is True
    assert run("chat.conversation.unblock", said, team()).blocked is False
    sent = run("chat.message.send", {**said, "text": "Sí, a las 10", "client_key": str(uuid.uuid4())}, team())
    assert raul.messages.get(author="team").id == sent.id
