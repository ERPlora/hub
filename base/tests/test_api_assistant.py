"""The assistant over HTTP: its routes, each bound to its operation; a round of the assistant that works from the
browser answers as a stream of frames (``text/event-stream``) the panel reads with ``fetch``; the gateway is
``fake_gateway`` (a real server). The chat has no turn whose tools run on the server.
"""

import json

import pytest
from asgiref.sync import async_to_sync

from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.fake_gateway import gateway, signed
from base.tests.routes import assert_bound
from live.operations import UnknownOperation, get

__all__ = ["gateway", "in_business_a", "signed"]

pytestmark = HUB_DB

HOST = {"HTTP_HOST": f"{A.key}.localhost"}
#: A question of the person.
ASK = {"role": "user", "content": "¿cuántos elementos tengo en Demo?"}


async def _read(stream) -> bytes:
    return b"".join([chunk async for chunk in stream])


def frames(response) -> list[dict]:
    """The frames of a turn, read as the server streams them: asynchronously (ASGI), piece by piece."""
    assert response["Content-Type"].startswith("text/event-stream") and response.is_async
    body = async_to_sync(_read)(response.streaming_content).decode()
    return [json.loads(chunk[len("data: "):]) for chunk in body.split("\n\n") if chunk.startswith("data: ")]


def post(client, path, body, **extra):
    return client.post(f"/api{path}", json.dumps(body), content_type="application/json", **HOST, **extra)


@pytest.mark.parametrize(
    "path, method, operation",
    [
        ("/assistant/usage", "GET", "base.assistant.usage"),
        ("/assistant/report", "POST", "base.assistant.report"),
    ],
)
def test_each_route_is_bound_to_its_operation(path, method, operation):
    assert_bound(method, path, operation)


def test_the_chat_has_no_turn_whose_tools_run_on_the_server(client, make_user, gateway):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    assert post(client, "/assistant/turn", {"messages": [ASK]}).status_code == 404
    with pytest.raises(UnknownOperation):
        get("base.assistant.turn")
    assert gateway.requests == []


def test_nobody_without_a_session_talks_to_the_assistant(client, gateway):
    assert client.get("/api/assistant/usage", **HOST).status_code == 401
    assert post(client, "/assistant/report", {"message_id": "m1", "reason": "other", "answer": "x"}).status_code == 401
    assert gateway.requests == []


# ── A round's answer, as the panel reads it ─────────────────────────────────────────────────────────────────────────

#: A round of the assistant that works from the browser, on in business A (``on_in_business_a``).
ROUND = {"messages": [ASK], "instructions": "Rules. In Spanish.", "index": "demo: item(list)"}
DOOR = "/internal/assistant/browser/stream"
#: A turn of the model that ends with neither a word nor a tool asked for.
NOTHING_SAID = {"type": "response", "output": [], "usage": {}, "continuation": None}


@pytest.fixture
def on_in_business_a(settings):
    settings.ASSISTANT_BROWSER_HUBS = [A.key]


def a_round(client, **extra):
    return frames(post(client, "/assistant/browser/turn", ROUND, **extra))


@pytest.mark.parametrize(
    ("language", "words"),
    [
        ("en", "I could not answer this. Try asking it another way."),
        ("es", "No he podido contestar a esto. Prueba a preguntarlo de otra forma."),
    ],
)
def test_an_answer_that_ends_saying_nothing_says_so_in_words(client, make_user, gateway, on_in_business_a, language, words):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.turn(NOTHING_SAID)
    got = a_round(client, HTTP_ACCEPT_LANGUAGE=language)
    assert got[0] == {"type": "text", "text": words}
    # Kept in the conversation too: an answer with no text is refused by the model at the next question.
    assert (got[-1]["type"], got[-1]["append"]) == ("done", [{"role": "assistant", "content": words}])


def test_a_round_that_only_asks_for_a_tool_adds_no_words(client, make_user, gateway, on_in_business_a):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.turn({"type": "function_call", "name": "hub_read", "call_id": "c1", "arguments": "{}"}, NOTHING_SAID)
    got = a_round(client)
    assert [frame["type"] for frame in got] == ["done"]
    assert got[-1]["append"][0]["content"] == "" and got[-1]["pending"][0]["call_id"] == "c1"


def test_a_round_that_failed_says_its_error_alone(client, make_user, gateway, on_in_business_a):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.turn({"type": "error", "code": "assistant.provider_unavailable", "retriable": True})
    got = a_round(client)
    assert [frame["type"] for frame in got] == ["error", "done"]
    assert got[-1]["append"] == []


def test_a_round_the_gateway_refused_closes_saying_it_brought_no_pages(client, make_user, gateway, on_in_business_a):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.reply(DOOR, status=503, json={"error": {"code": "assistant.no_model", "message": "x"}})
    got = a_round(client)
    assert [frame["type"] for frame in got] == ["error", "done"]
    assert got[-1]["web"] is False


def test_a_round_too_heavy_is_refused_before_it_is_read(client, make_user, on_in_business_a):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    from base.api.assistant import MAX_ASSISTANT_TURN_BODY

    response = client.post(
        "/api/assistant/browser/turn", b"x", content_type="application/json",
        CONTENT_LENGTH=MAX_ASSISTANT_TURN_BODY + 1, **HOST,
    )
    assert response.status_code == 413


def test_usage_and_report_go_through_their_routes(client, make_user, gateway):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.reply("/internal/assistant/usage", json={"used": 1, "limit": 30, "resets_at": None, "demo": False})
    gateway.reply("/internal/assistant/report", status=202, json={"sent": True, "duplicate": False})
    assert client.get("/api/assistant/usage", **HOST).json()["limit"] == 30
    report = {"message_id": "m1", "reason": "harmful", "answer": "x"}
    assert post(client, "/assistant/report", report).json() == {"sent": True, "duplicate": False}


def test_a_long_answer_can_be_reported_whole(client, make_user, gateway):
    """An answer with a long table runs past 4,000 characters: the Hub takes what erplora.com's door takes."""
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.reply("/internal/assistant/report", status=202, json={"sent": True, "duplicate": False})
    answer = "| a | b |\n" * 2_000
    report = {"message_id": "m1", "reason": "incorrect", "question": "¿?" * 3_000, "answer": answer}
    assert post(client, "/assistant/report", report).status_code == 200
    assert gateway.sent("/internal/assistant/report")[0].body["answer"] == answer


# ── Whether the answer came from the web, end to end (hub#870, BASE-F105) ──────────────────────────────────────────


def test_a_round_that_searched_the_web_tells_the_browser_and_its_report_tells_erplora(
    client, make_user, gateway, on_in_business_a
):
    """The whole way of the mark through the Hub: the gateway's ``{type: web}`` closes the round as ``done.web``, and
    the report the browser sends back with it reaches erplora.com's door with it, which then does not mail the answer."""
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.turn(
        {"type": "web"},
        {"type": "text_delta", "text": "El plazo acaba el 20 (aeat.es)."},
        {"type": "response", "output": [], "usage": {}, "continuation": None},
    )
    got = a_round(client)
    assert [frame["type"] for frame in got] == ["text", "done"]
    assert got[-1]["web"] is True
    gateway.reply("/internal/assistant/report", status=202, json={"sent": True, "duplicate": False})
    report = {"message_id": "m1", "reason": "incorrect", "question": "¿Cuándo acaba el plazo?", "answer": got[0]["text"]}
    assert post(client, "/assistant/report", {**report, "web": got[-1]["web"]}).json() == {"sent": True, "duplicate": False}
    seen = gateway.sent("/internal/assistant/report")[0]
    assert seen.body["web"] is True
    assert signed(seen)


def test_a_round_that_did_not_search_lets_support_read_its_report(client, make_user, gateway, on_in_business_a):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.turn({"type": "text_delta", "text": "Tienes 2."}, {"type": "response", "output": [], "usage": {}, "continuation": None})
    done = a_round(client)[-1]
    assert done["web"] is False
    gateway.reply("/internal/assistant/report", status=202, json={"sent": True, "duplicate": False})
    post(client, "/assistant/report", {"message_id": "m1", "reason": "other", "answer": "Tienes 2.", "web": done["web"]})
    assert gateway.sent("/internal/assistant/report")[0].body["web"] is False


def test_a_report_of_an_answer_kept_before_the_mark_leaves_the_web_out(client, make_user, gateway):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    gateway.reply("/internal/assistant/report", status=202, json={"sent": True, "duplicate": False})
    post(client, "/assistant/report", {"message_id": "m1", "reason": "other", "answer": "x"})
    assert "web" not in gateway.sent("/internal/assistant/report")[0].body
