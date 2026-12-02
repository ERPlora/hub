"""ERPlora's support from the assistant's chat. Two tools, each for its own thing and named by its own place:
``base.support.send`` writes in the conversation with support (a question, talking to a person) and
``base.support.report`` tells them something fails («Report a problem»). The model never sees the files a message may
carry: they are attached on the Support screen."""

import json

import httpx
import pytest
import respx
from live import assistant as shared
from live.operations import get

from base import assistant
from base.models import Membership
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.account_sessions import ACCOUNT_ID, account, ana
from base.tests.test_assistant_asks import context_of, offered_place, place_of_no_ask
from base.tests.test_support_chat import MESSAGE, SAAS, SEND, send

__all__ = ["account", "ana", "context_of", "in_business_a"]

pytestmark = HUB_DB


@pytest.mark.parametrize("name", ["base.support.send", "base.support.report"])
def test_both_ways_to_support_are_tools_of_the_chat(name):
    assert assistant.tools.is_tool(get(name))


def test_the_model_is_told_of_the_words_and_never_of_the_files():
    spec = shared.tool_spec(get("base.support.send"))

    assert set(spec["parameters"]["properties"]) == {"text", "page"}
    assert "base64" not in json.dumps(spec)


@respx.mock
def test_a_message_without_files_reaches_support(client, account):
    route = respx.post(SAAS + SEND).mock(return_value=httpx.Response(200, json=MESSAGE))

    response = send(client, attachments=[])

    assert response.status_code == 200, response.content
    sent = json.loads(route.calls.last.request.content)
    assert (sent["account"], sent["text"], sent["attachments"]) == (ACCOUNT_ID, "The printer stops", [])


@pytest.mark.parametrize(("language", "name", "label"), [("en", "Support", "Message"), ("es", "Soporte", "Mensaje")])
def test_its_card_says_the_message_and_the_screen_the_answer_is_read_on(language, name, label):
    card = assistant.cards.card(get("base.support.send"), {"text": "La pantalla de cobro se queda colgada"}, language)

    assert card["app_name"] == name
    assert [(field["label"], field["value"]) for field in card["fields"]] == [
        (label, "La pantalla de cobro se queda colgada")
    ]


@pytest.mark.parametrize(("language", "name"), [("en", "Report a problem"), ("es", "Reportar un problema")])
def test_a_report_s_card_says_the_user_menu_s_report_a_problem(language, name):
    told = {"subject": "La caja no cuadra", "description": "El total sale dos veces."}

    card = assistant.cards.card(get("base.support.report"), told, language)

    assert card["app_name"] == name
    assert [field["value"] for field in card["fields"]] == list(told.values())


def test_each_receipt_is_named_by_its_own_place():
    assert assistant.cards.screen(get("base.support.send")) == "support"
    assert assistant.cards.screen(get("base.support.messages")) == "support"
    assert assistant.cards.screen(get("base.support.report")) == "report"


def test_no_phrase_asks_for_both():
    sends, reports = (shared.asks_of(get(name)) for name in ("base.support.send", "base.support.report"))

    assert {language: set(sends[language]) & set(reports[language]) for language in ("en", "es")} == {"en": set(), "es": set()}


@pytest.mark.parametrize(
    ("language", "wanted", "other", "phrase"),
    [
        ("es", "base.support.report", "base.support.send", "repórtale a ERPlora que se cuelga la pantalla de cobrar"),
        ("en", "base.support.report", "base.support.send", "report to ERPlora that the checkout screen hangs"),
        ("es", "base.support.send", "base.support.report", "¿puedo hablar con alguien de soporte? Es por mi plan"),
        ("en", "base.support.send", "base.support.report", "can I talk to someone in support about my subscription?"),
        ("es", "base.support.send", "base.support.report", "quiero chatear con soporte"),
        ("en", "base.support.send", "base.support.report", "chat with support"),
    ],
)
def test_a_failure_is_reported_and_a_question_is_talked_over(context_of, language, wanted, other, phrase):
    tools = assistant.tools.catalog(context_of(Membership.Role.OWNER, language))

    place, behind = place_of_no_ask(tools, wanted, phrase, language), offered_place(tools, other, phrase, language)

    assert place is not None and place <= 10
    assert behind is None or place < behind
