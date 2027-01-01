"""A round of the assistant that works from the browser, through erplora.com's gateway (``base.assistant.browser_turn``)."""

import pytest
from live import assistant as shared
from live.errors import OperationError
from live.operations import get
from pydantic import ValidationError

from base import assistant
from base.ai import attachments
from base.assistant import not_from_chat
from base.services.assistant import LAST_ROUND
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.assistant_context import ctx
from base.tests.fake_gateway import gateway, signed
from base.tests.routes import assert_bound
from base.tests.test_api_assistant import frames, post
from base.tests.test_services_assistant import answered_rounds

__all__ = ["gateway", "in_business_a"]

pytestmark = HUB_DB

DOOR = "/internal/assistant/browser/stream"
ASK = {"role": "user", "content": "crea el elemento Mesa 4"}
TOOLS = [
    {"name": name, "description": "One of the three.", "parameters": {"type": "object"}}
    for name in ("hub_describe", "hub_read", "hub_write")
]
TURN = {"messages": [ASK], "instructions": "Rules. In Spanish.", "index": "demo: item(list)", "page_tools": TOOLS}


@pytest.fixture(autouse=True)
def on_in_business_a(settings):
    settings.ASSISTANT_BROWSER_HUBS = [A.key]


def turn(**data) -> dict:
    op = get("base.assistant.browser_turn")
    return op(ctx(), op.input.model_validate({**TURN, **data})).model_dump(mode="json")


def test_its_route_is_bound_to_its_operation():
    assert_bound("POST", "/assistant/browser/turn", "base.assistant.browser_turn")


def test_where_it_is_off_the_round_is_refused_and_goes_nowhere(client, make_user, settings, gateway):
    settings.ASSISTANT_BROWSER_HUBS = ["another"]
    with pytest.raises(OperationError) as caught:
        turn()
    assert (caught.value.code, caught.value.status) == ("base.assistant_browser_off", 403)
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    response = post(client, "/assistant/browser/turn", TURN)
    assert (response.status_code, response.json()["error"]["code"]) == (403, "base.assistant_browser_off")
    assert gateway.requests == []


def test_it_is_no_tool_of_the_assistant_of_the_server():
    assert not assistant.tools.is_tool(get("base.assistant.browser_turn"))


def test_nobody_without_a_session_reaches_it(client, gateway):
    assert post(client, "/assistant/browser/turn", TURN).status_code == 401
    assert gateway.requests == []


def sent_by(client, make_user, gateway, **data) -> dict:
    """What erplora.com receives of a round with ``data``."""
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.reply(DOOR, frames=[{"type": "text_delta", "text": "Hola"}, "[DONE]"])
    frames(post(client, "/assistant/browser/turn", {**TURN, **data}))
    [seen] = gateway.sent(DOOR)
    assert signed(seen)
    return seen.body


def test_a_round_goes_signed_to_its_own_door_and_streams_the_same_frames(client, make_user, gateway):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    call = {"type": "function_call", "name": "hub_describe", "call_id": "c1", "arguments": '{"app": "demo"}'}
    gateway.reply(DOOR, frames=[
        {"type": "text_delta", "text": "Un momento."}, call,
        {"type": "response", "output": [call], "usage": {}, "continuation": "tok"},
        {"type": "usage", "used": 4, "limit": 30, "resets_at": None, "demo": False}, "[DONE]",
    ])
    got = frames(post(client, "/assistant/browser/turn", TURN))
    assert [frame["type"] for frame in got] == ["text", "usage", "done"]
    assert got[-1]["pending"] == [{"call_id": "c1", "name": "hub_describe", "arguments": '{"app": "demo"}'}]
    assert (got[-1]["continuation"], got[-1]["note"]) == ("tok", True)
    [seen] = gateway.sent(DOOR)
    assert signed(seen)
    assert seen.body == {
        "hub": A.key, "messages": [ASK], "instructions": seen.body["instructions"], "index": TURN["index"],
        "tools": [{"type": "function", **tool} for tool in TOOLS],
    }
    never, rules = seen.body["instructions"].split("\n\n")
    assert (never.splitlines()[0], rules) == (not_from_chat.HEADER, TURN["instructions"])
    assert gateway.sent("/internal/assistant/chat/stream") == []


def test_what_the_open_page_says_and_the_files_go_as_in_the_servers_turn(client, make_user, gateway):
    photo = {"type": "image_url", "image_url": {"url": "data:image/png;base64,AA=="}, "filename": "carta.png"}
    messages = [{"role": "user", "content": [{"type": "text", "text": "mira"}, photo]}]
    now = {"sheet_read": {"lines": 2}}
    sent = sent_by(client, make_user, gateway, messages=messages, page_now=now, continuation="tok")
    named = attachments.for_gateway(messages)
    assert sent["messages"] == assistant.page_tools.with_now(named, now)
    assert sent["continuation"] == "tok"


def test_the_last_round_offers_no_tool_and_says_so_with_the_language_still_last(client, make_user, gateway):
    before = turn(messages=answered_rounds(shared.MAX_ROUNDS - 1))
    assert before["tools"] and before["instructions"].endswith(f"\n\n{TURN['instructions']}")
    assert not before["instructions"].startswith(LAST_ROUND)
    sent = sent_by(client, make_user, gateway, messages=answered_rounds(shared.MAX_ROUNDS), continuation="tok")
    # erplora.com takes a round without tools only when it goes on with another.
    assert (sent["tools"], sent["continuation"], sent["index"]) == ([], "tok", TURN["index"])
    last, never, rules = sent["instructions"].split("\n\n")
    assert (last, never.splitlines()[0], rules) == (LAST_ROUND, not_from_chat.HEADER, TURN["instructions"])


def test_asked_for_what_is_never_done_from_the_chat_the_model_hears_the_link_to_its_screen():
    op = get("base.assistant.browser_turn")
    asked = {"role": "user", "content": "revoca la clave de API de la tienda"}
    rules = "Rules.\n\nAlways answer in the person's language: Spanish."
    data = op.input.model_validate({**TURN, "messages": [asked], "instructions": rules})
    told = op(ctx(frozenset({"*"})), data).model_dump(mode="json")["instructions"]
    before, never, language = told.split("\n\n")
    assert (before, language) == ("Rules.", "Always answer in the person's language: Spanish.")
    header, *lines = never.splitlines()
    assert header == not_from_chat.HEADER
    assert "- [Employees › API keys](/employees#apikeys): base.api_key.create, base.api_key.rotate, base.api_key.revoke" in lines


def test_a_model_that_goes_on_asking_after_it_goes_no_further(client, make_user, gateway):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    over = {**TURN, "messages": answered_rounds(shared.MAX_ROUNDS + 2)}
    got = frames(post(client, "/assistant/browser/turn", over))
    assert [(frame["type"], frame.get("code")) for frame in got] == [("error", "assistant.too_many_steps"), ("done", None)]
    assert gateway.requests == []


def test_a_round_takes_the_browsers_tools_beside_the_most_a_page_offers():
    turn_in = get("base.assistant.browser_turn").input
    page = [{**TOOLS[0], "name": f"page_{at}"} for at in range(17)]
    assert len(turn_in.model_validate({**TURN, "page_tools": page[:15] + TOOLS}).page_tools) == 18
    with pytest.raises(ValidationError):
        turn_in.model_validate({**TURN, "page_tools": page + TOOLS})


def test_tools_a_page_offers_alone_go_alone_as_in_the_servers_turn():
    # A report's notebook answers what is asked in it with its blocks, never with a read of the Hub.
    notebook = [{"name": name, "description": "The notebook's.", "parameters": {"type": "object"}} for name in ("run_block", "cannot_answer")]
    assert [tool["name"] for tool in turn(page_tools=TOOLS + notebook)["tools"]] == ["run_block", "cannot_answer"]
    assert [tool["name"] for tool in turn()["tools"]] == ["hub_describe", "hub_read", "hub_write"]
