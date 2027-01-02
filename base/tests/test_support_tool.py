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
from base import cards
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.account_sessions import ACCOUNT_ID, account, ana
from base.tests.test_assistant_asks import context_of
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
    card = cards.card(get("base.support.send"), {"text": "La pantalla de cobro se queda colgada"}, language)

    assert card["app_name"] == name
    assert [(field["label"], field["value"]) for field in card["fields"]] == [
        (label, "La pantalla de cobro se queda colgada")
    ]


@pytest.mark.parametrize(("language", "name"), [("en", "Report a problem"), ("es", "Reportar un problema")])
def test_a_report_s_card_says_the_user_menu_s_report_a_problem(language, name):
    told = {"subject": "La caja no cuadra", "description": "El total sale dos veces."}

    card = cards.card(get("base.support.report"), told, language)

    assert card["app_name"] == name
    assert [field["value"] for field in card["fields"]] == list(told.values())


def test_each_receipt_is_named_by_its_own_place():
    assert cards.screen(get("base.support.send")) == "support"
    assert cards.screen(get("base.support.messages")) == "support"
    assert cards.screen(get("base.support.report")) == "report"
