"""Writing to support from the assistant's chat: ``base.support.send`` is a tool, the model never sees the files a message
may carry (they are attached on the Support screen) and its card names that screen."""

import json

import httpx
import pytest
import respx
from django.utils import translation
from live import assistant as shared
from live.operations import get

from base import assistant
from base.tenancy.tests.business import HUB_DB, in_business_a
from base.tests.account_sessions import ACCOUNT_ID, account, ana
from base.tests.test_support_chat import MESSAGE, SAAS, SEND, send

__all__ = ["account", "ana", "in_business_a"]

pytestmark = HUB_DB


def test_writing_to_support_is_a_tool_of_the_chat():
    assert assistant.tools.is_tool(get("base.support.send"))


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


@pytest.mark.parametrize(("language", "name"), [("en", "Support"), ("es", "Soporte")])
def test_its_card_names_the_screen_the_answer_is_read_on(language, name):
    op = get("base.support.send")
    with translation.override(language):
        assert (assistant.cards.screen(op), assistant.cards.app_name(op)) == ("support", name)
