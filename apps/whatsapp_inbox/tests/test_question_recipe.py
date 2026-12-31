"""The automatic answer that only answers questions (WHATSAPP_INBOX-F42 to F44), end to end as
``test_relay_auto_replies.py``: with what the business publishes, the menu when they ask for it and the mark on what it
does not know."""

import pytest

from apps.flow import document, recipes
from apps.flow.models import FlowRun
from apps.flow.tests.test_recipes import without
from apps.inventory.models import Category, Product, ProductCategory
from apps.customer.models import Customer
from apps.website.tests.conftest import full_content
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.tests.conftest import HUB_DB_COMMITTED, NOW, A, connect, ctx_for, receive, run
from apps.whatsapp_inbox.tests.test_relay_auto_replies import CHAT, SORRY, THANKS, door_takes, outbound, restaurant
from base.tests.agent_turns import said

pytestmark = HUB_DB_COMMITTED

REF = "whatsapp_inbox/questions_from_whatsapp"
#: What the assistant of this answer could tell a stranger: only what every operation of its steps reads.
READS = {"whatsapp_inbox.message.get", "whatsapp_inbox.public_info.get"}


@pytest.fixture
def bar(db):
    """A bar with its number connected, its menu and its website published, that takes no bookings by WhatsApp."""
    connect()
    for order, (part, dish, price) in enumerate([("Tapas", "Croquetas", 850), ("Postres", "Tarta", 600)]):
        category = Category.objects.create(name=part, slug=part.lower(), order=order)
        ProductCategory.objects.create(product=Product.objects.create(name=dish, sku=dish, price=price), category=category)
    content = full_content(catalog={"source": "inventory"})
    run("website.site.save", {"template": "classic", "theme": {}, "content": content})
    run("website.site.publish")
    run("flow.recipe.enable", {"recipe": REF}, ctx_for("hub_owner"))


def writes(text: str, number: int = 1) -> None:
    receive(f"wamid.IN{number}", "34600111222", contact_name="Lucía", text=text, sent_at=NOW.isoformat())


def test_a_question_is_answered_with_what_the_business_shows_and_no_tool(bar, gateway, tick):
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=said("Estamos en Gran Vía 1, Madrid."))
    writes("¿Dónde estáis?")

    tick()

    [asked] = gateway.sent(CHAT)
    prompt = asked.body["messages"][0]["content"]
    assert [tool["name"] for tool in asked.body["tools"]] == ["answer"]
    assert "] Customer: ¿Dónde estáis?\n———\n" in prompt
    assert "Address: Gran Vía 1, 28013 Madrid" in prompt and "[Tapas]\n- Croquetas — €8.50" in prompt
    assert outbound() == [THANKS, "Estamos en Gran Vía 1, Madrid."]
    assert Conversation.objects.get().needs_attention is False
    assert Customer.objects.count() == 0  # a question makes no card
    assert FlowRun.objects.get().status == FlowRun.Status.SUCCEEDED


def test_the_menu_they_ask_for_goes_in_messages_the_hub_writes(bar, gateway, tick):
    door_takes(gateway, 6)
    gateway.reply(CHAT, json=said("¡Claro! Aquí la tienes.", catalog="all"))
    gateway.reply(CHAT, json=said("Estos son los postres.", catalog="Postres"))
    writes("¿Me mandas la carta?")
    tick()
    assert outbound() == [
        THANKS, "¡Claro! Aquí la tienes.", "*Tapas*\nCroquetas — €8.50", "*Postres*\nTarta — €6.00"
    ]

    writes("¿Y los postres?", 2)
    tick()

    assert outbound()[4:] == ["Estos son los postres.", "*Postres*\nTarta — €6.00"]
    assert Conversation.objects.get().needs_attention is False


def test_what_it_does_not_know_is_left_to_the_team(bar, gateway, tick):
    door_takes(gateway, 2)
    answer = "No lo sé: alguien del equipo te contesta por aquí."
    gateway.reply(CHAT, json=said(answer, for_the_team="Si hay terraza"))
    writes("¿Tenéis terraza?")

    tick()

    assert outbound() == [THANKS, answer]
    assert Conversation.objects.get().needs_attention is True
    assert run("whatsapp_inbox.conversation.count_awaiting_reply", {}).count == 1


def test_when_the_assistant_fails_they_get_the_apology(bar, gateway, tick):
    door_takes(gateway, 2)
    gateway.reply(CHAT, status=429, json={"error": {"code": "agent.quota_exceeded", "message": "x", "retriable": False}})
    writes("¿Abrís hoy?")

    tick()

    assert outbound() == [THANKS, SORRY]
    assert Conversation.objects.get().needs_attention is True


def test_a_booking_answer_answers_questions_too(gateway, tick):
    restaurant()
    door_takes(gateway, 2)
    gateway.reply(CHAT, json=said("De eso no tengo el dato.", for_the_team="Si hay terraza"))
    writes("¿Tenéis terraza?")

    tick()

    assert outbound() == [THANKS, "De eso no tengo el dato."]
    assert Conversation.objects.get().needs_attention is True


def test_it_reads_nothing_but_the_message_and_what_the_business_shows():
    [recipe] = [recipe for recipe in recipes.shelf(A)[0] if recipe.ref == REF]
    steps = recipes.build(recipe, "en")["steps"]
    assert {step["operation"] for step in steps if step["kind"] == "query"} == READS
    [assistant] = [step for step in steps if step["kind"] == "assistant"]
    assert assistant["tools"] == []
    assert recipes.grants(recipe) == document.required_grants(steps)


@pytest.mark.parametrize("app", ["appointment", "reservation", "website", "schedule", "inventory", "service"])
def test_it_is_offered_whichever_of_the_apps_it_reads_the_business_lacks(monkeypatch, app):
    without(monkeypatch, app)
    assert REF in {recipe.ref for recipe in recipes.shelf(A)[0]}


def test_each_permission_and_its_words_are_said_in_both_languages():
    [recipe] = [recipe for recipe in recipes.shelf(A)[0] if recipe.ref == REF]
    english, spanish = recipes.reasons(recipe, "en"), recipes.reasons(recipe, "es")
    assert all(spanish[name] and spanish[name] != english[name] for name in recipes.grants(recipe))
    assert all(recipes.words(recipe, "es")[key] != text for key, text in recipes.words(recipe, "en").items())
