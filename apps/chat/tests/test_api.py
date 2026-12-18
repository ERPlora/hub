"""Chat's routes and its public page's door: the settings over HTTP for the team, the page at ``/chat`` of the business's
host, and the page's calls as its script makes them, through ``/p/<slug>/api/<operation>``, for business A's host, with
the conversation's key in the body."""

import base64
import json
import uuid

import pytest
from live.ninja import ensure_api_parity

from apps.chat.api import router
from apps.chat.models import Conversation, Settings
from apps.email_inbox.tests.conftest import make_user
from base.tests.routes import bound_routes, published_routes, spa_routes
from base.tests.test_spa import csp_directives
from config.api import api

from .conftest import HOST, HUB_DB, A, key_of

#: The fixtures this module takes from the inbox's tests.
__all__ = ["make_user"]

pytestmark = HUB_DB

ROUTES = {
    ("GET", "/chat/settings", "chat.settings.get"),
    ("POST", "/chat/settings/update", "chat.settings.update"),
    ("GET", "/chat/page/qr", "chat.page.qr"),
    ("GET", "/chat/conversations", "chat.conversation.list"),
    ("GET", "/chat/conversations/detail", "chat.conversation.get"),
    ("GET", "/chat/conversations/count_unread", "chat.conversation.count_unread"),
    ("GET", "/chat/conversations/notices", "chat.conversation.notices"),
    ("POST", "/chat/conversations/read", "chat.conversation.read"),
    ("POST", "/chat/conversations/set_status", "chat.conversation.set_status"),
    ("POST", "/chat/conversations/block", "chat.conversation.block"),
    ("POST", "/chat/conversations/unblock", "chat.conversation.unblock"),
    ("GET", "/chat/messages", "chat.message.list"),
    ("POST", "/chat/messages/send", "chat.message.send"),
    ("GET", "/chat/attachments", "chat.attachment.get"),
}


def door(client, operation: str, data: dict | None = None, **headers):
    """A call of the chat page through the door: the input as the JSON body."""
    return client.post(
        f"/p/{A.key}/api/{operation}", json.dumps(data or {}), content_type="application/json", HTTP_HOST=HOST, **headers
    )


def first_message(**fields) -> dict:
    return {"email": "carmen@correo.example", "text": "Hola", "client_key": str(uuid.uuid4())} | fields


@pytest.fixture
def owner_client(client, make_user):
    client.force_login(make_user("marta", role="hub_owner"))
    return client


# The team's routes


def test_each_route_is_bound_to_its_operation():
    assert bound_routes(router) == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


def test_openapi_matches_the_spa_route_map(client):
    assert published_routes(client, "chat.", HOST) == spa_routes("chat.") == ROUTES


def test_the_owner_closes_the_chat_over_http(owner_client):
    saved = owner_client.post(
        "/api/chat/settings/update", json.dumps({"open": False}), content_type="application/json", HTTP_HOST=HOST
    )
    assert saved.status_code == 200, saved.content
    read = owner_client.get("/api/chat/settings", HTTP_HOST=HOST).json()
    assert (read["open"], read["website_button"]) == (False, False)
    assert read["page_url"] == f"http://{HOST}/chat"


def test_the_owner_downloads_the_chat_page_s_qr_as_the_image_it_is(owner_client):
    png = owner_client.get("/api/chat/page/qr", {"format": "png"}, HTTP_HOST=HOST)
    assert (png.status_code, png["Content-Type"]) == (200, "image/png")
    assert png["Content-Disposition"] == f'attachment; filename="chat-qr-{A.key}.png"'
    assert png.content.startswith(b"\x89PNG")
    svg = owner_client.get("/api/chat/page/qr", {"format": "svg"}, HTTP_HOST=HOST, HTTP_ACCEPT="application/json")
    assert (svg.status_code, svg.json()["url"], svg.json()["content_type"]) == (200, f"http://{HOST}/chat", "image/svg+xml")


def test_an_employee_has_no_chat_settings(client, make_user):
    client.force_login(make_user("luis", role="hub_employee"))
    assert client.get("/api/chat/settings", HTTP_HOST=HOST).status_code == 403


def test_an_employee_reads_answers_and_closes_a_conversation_over_http(client, make_user):
    client.force_login(make_user("luis", role="hub_employee"))
    door(client, "chat.public.send", first_message())
    conversation = str(Conversation.objects.get().id)
    listed = client.get("/api/chat/conversations", {"unread": "true"}, HTTP_HOST=HOST).json()
    assert [row["id"] for row in listed["rows"]] == [conversation]
    answer = {"conversation_id": conversation, "text": "Sí, a las 10", "client_key": str(uuid.uuid4())}
    answered = client.post("/api/chat/messages/send", json.dumps(answer), content_type="application/json", HTTP_HOST=HOST)
    assert answered.status_code == 200, answered.content
    read = client.post(
        "/api/chat/conversations/read", json.dumps({"conversation_id": conversation}), content_type="application/json",
        HTTP_HOST=HOST,
    )  # fmt: skip
    assert read.json()["unread"] is False
    thread = client.get("/api/chat/messages", {"conversation_id": conversation}, HTTP_HOST=HOST).json()
    assert [(m["author"], m["text"]) for m in thread["messages"]] == [("customer", "Hola"), ("agent", "Sí, a las 10")]


def test_an_employee_blocks_a_visitor_whom_the_door_refuses_until_unblocked(client, make_user):
    client.force_login(make_user("luis", role="hub_employee"))
    key = door(client, "chat.public.send", first_message()).json()["key"]
    conversation = json.dumps({"conversation_id": str(Conversation.objects.get().id)})

    blocked = client.post("/api/chat/conversations/block", conversation, content_type="application/json", HTTP_HOST=HOST)
    assert (blocked.status_code, blocked.json()["blocked"]) == (200, True)
    again = {"text": "¿Seguís ahí?", "key": key, "client_key": str(uuid.uuid4())}
    refused = door(client, "chat.public.send", again, HTTP_ACCEPT_LANGUAGE="es")
    assert refused.status_code == 403
    assert refused.json()["error"] == {"code": "chat.blocked", "message": "No puedes escribir en este chat."}

    client.post("/api/chat/conversations/unblock", conversation, content_type="application/json", HTTP_HOST=HOST)
    assert door(client, "chat.public.send", again).status_code == 200


@pytest.mark.usefixtures("hub_files")
def test_an_answer_takes_the_photos_of_a_phone(client, make_user):
    client.force_login(make_user("luis", role="hub_employee"))
    door(client, "chat.public.send", first_message())
    conversation = str(Conversation.objects.get().id)
    photo = base64.b64encode(b"\xff\xd8" + b"x" * (4 * 1024 * 1024)).decode()
    answer = {
        "conversation_id": conversation,
        "text": "",
        "attachments": [{"name": "hueco.jpg", "data": photo}],
        "client_key": str(uuid.uuid4()),
    }
    answered = client.post("/api/chat/messages/send", json.dumps(answer), content_type="application/json", HTTP_HOST=HOST)
    assert answered.status_code == 200, answered.content[:200]


# The public page


@pytest.mark.usefixtures("spa_manifest")
def test_the_page_is_served_without_a_session(client):
    response = client.get("/chat", HTTP_HOST=HOST)
    assert response.status_code == 200
    assert response["Content-Type"].startswith("text/html")


@pytest.mark.usefixtures("spa_manifest")
def test_only_its_own_host_frames_the_page_the_website_s_window(client):
    response = client.get("/chat", HTTP_HOST=HOST)
    assert csp_directives(response)["frame-ancestors"] == "'self'"
    assert response["X-Frame-Options"] == "SAMEORIGIN"


def test_the_page_reads_whose_it_is_through_the_door(client):
    page = door(client, "chat.public.page")
    assert page.status_code == 200, page.content
    assert (page.json()["open"], page.json()["website_button"]) == (True, False)


def test_a_customer_starts_a_conversation_and_follows_it_with_its_key_and_no_cookie(client):
    sent = door(client, "chat.public.send", first_message(), HTTP_ACCEPT_LANGUAGE="es")
    assert sent.status_code == 200, sent.content
    assert not sent.cookies
    key = sent.json()["key"]
    door(client, "chat.public.send", {"text": "¿Seguís ahí?", "key": key, "client_key": str(uuid.uuid4())})
    read = door(client, "chat.public.messages", {"key": key}).json()
    assert [message["text"] for message in read["messages"]] == ["Hola", "¿Seguís ahí?"]


@pytest.mark.usefixtures("spa_manifest")
def test_serving_the_page_of_the_email_s_link_confirms_nothing_and_the_page_s_call_does(client):
    started = door(client, "chat.public.send", first_message()).json()["key"]
    email_link = key_of(Conversation.objects.get())

    assert client.get(f"/chat/{email_link}", HTTP_HOST=HOST).status_code == 200
    assert door(client, "chat.public.messages", {"key": started}).status_code == 200

    assert door(client, "chat.public.confirm", {"key": email_link}).status_code == 200
    assert door(client, "chat.public.messages", {"key": started}).status_code == 404
    assert door(client, "chat.public.messages", {"key": email_link}).status_code == 200


def test_a_key_that_opens_nothing_answers_404_in_the_visitor_s_language(client):
    refused = door(client, "chat.public.messages", {"key": "k" * 43}, HTTP_ACCEPT_LANGUAGE="es")
    assert refused.status_code == 404
    assert refused.json()["error"] == {
        "code": "chat.conversation_not_found",
        "message": "Este enlace ya no abre ninguna conversación. Puedes empezar otra.",
    }


def test_an_email_that_is_no_address_is_refused_on_its_field(client):
    refused = door(client, "chat.public.send", first_message(email="carmen"))
    assert refused.status_code == 422
    assert set(refused.json()["error"]["fields"]) == {"email"}


def test_a_closed_chat_answers_409_in_the_visitor_s_language(client):
    Settings.objects.create(is_open=False)
    refused = door(client, "chat.public.send", first_message(), HTTP_ACCEPT_LANGUAGE="es")
    assert refused.status_code == 409
    assert refused.json()["error"] == {"code": "chat.closed", "message": "Este chat no está disponible."}


@pytest.mark.usefixtures("hub_files")
def test_the_door_takes_a_photo_of_a_phone(client):
    photo = base64.b64encode(b"\xff\xd8" + b"x" * (4 * 1024 * 1024)).decode()
    sent = door(client, "chat.public.send", first_message(attachments=[{"name": "foto.jpg", "data": photo}]))
    assert sent.status_code == 200, sent.content[:200]


def test_the_team_operations_are_not_on_the_door(client):
    assert door(client, "chat.settings.get").status_code == 404
