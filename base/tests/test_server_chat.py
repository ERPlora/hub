"""Whether the chat of the assistant runs on the server in this environment (``base/assistant/server_chat.py``). Off
(``ASSISTANT_SERVER_CHAT_ENABLED``), the chat's turn is refused before it reaches erplora.com, while the assistant that
works from the browser and the work nobody watches in the chat (``base.ai.once``) go on as before."""

import pytest
from live.errors import OperationError
from live.operations import get

from base.assistant import not_from_chat, server_chat
from base.ai import once
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.assistant_context import ctx
from base.tests.fake_gateway import gateway
from base.tests.test_api_assistant import post

__all__ = ["gateway", "in_business_a"]

pytestmark = HUB_DB

ASK = {"role": "user", "content": "crea el elemento Mesa 4"}
CHAT = "/internal/assistant/chat"


def turn(name: str, data: dict) -> dict:
    op = get(name)
    return op(ctx(), op.input.model_validate(data)).model_dump(mode="json")


def test_it_is_on_unless_the_deployment_turns_it_off(settings):
    assert settings.ASSISTANT_SERVER_CHAT_ENABLED is True
    assert server_chat.is_on() is True
    settings.ASSISTANT_SERVER_CHAT_ENABLED = False
    assert server_chat.is_on() is False


def test_off_the_chats_turn_is_refused_with_its_own_code_and_goes_nowhere(client, make_user, settings, gateway):
    settings.ASSISTANT_SERVER_CHAT_ENABLED = False
    with pytest.raises(OperationError) as caught:
        turn("base.assistant.turn", {"messages": [ASK]})
    assert (caught.value.code, caught.value.status) == ("base.assistant_server_off", 403)
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    response = post(client, "/assistant/turn", {"messages": [ASK]})
    assert (response.status_code, response.json()["error"]["code"]) == (403, "base.assistant_server_off")
    assert gateway.requests == []


def test_off_the_assistant_of_the_browser_still_makes_its_rounds_ready(settings):
    settings.ASSISTANT_SERVER_CHAT_ENABLED = False
    settings.ASSISTANT_BROWSER_HUBS = ["*"]
    plan = turn("base.assistant.browser_turn", {"messages": [ASK], "instructions": "Rules.", "index": "demo: item(list)"})
    never, rules = plan["instructions"].split("\n\n")
    assert (plan["messages"], never.splitlines()[0], rules, plan["stop"]) == ([ASK], not_from_chat.HEADER, "Rules.", "")


def test_off_the_work_nobody_watches_in_the_chat_still_reaches_erplora_com(settings, gateway, monkeypatch):
    settings.ASSISTANT_SERVER_CHAT_ENABLED = False
    monkeypatch.setattr(once, "PAUSES", (0, 0))
    gateway.reply(CHAT, json={"output": [{"type": "message", "content": [{"type": "output_text", "text": "Total: 12"}]}]})
    answer = once.turn("a.erplora.com", messages=[{"role": "user", "content": "Sum it"}], tools=[], instructions="Brief")
    assert answer.text == "Total: 12"
    assert len(gateway.sent(CHAT)) == 1
