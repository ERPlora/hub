"""A page of the public door at the root of the business's address: today the chat's, ``/chat`` and ``/chat/<key>`` of
the business's host, which replace ``/p/<slug>/chat``.

Its key takes only the exact form the chat gives (``public_root_pages``), so every other path under ``/chat/`` stays a
screen of the team. The page is the same HTML whatever its key, tells the next site nothing of where the visitor comes
from and is not indexed; its calls still go through ``/p/<slug>/api/<operation>``.
"""

import re
import uuid

import pytest
from django.test import Client
from django.urls import resolve

from apps.chat.keys import key_for
from base import public_home
from base.public_door import call, open_page, open_root_page
from base.spa import spa
from base.tenancy.tests.business import HOST, HUB_DB, A, B
from base.tests.test_public_door import B_HOST, policy, turn_off
from base.tests.test_spa import csp_nonce, json_block

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

KEY = key_for(uuid.UUID(int=7), "carmen@example.com")
OTHER_KEY = key_for(uuid.UUID(int=7), "luis@example.com")


def same_for_everyone(response) -> str:
    """``response``'s HTML without what changes on each load (the CSP nonce)."""
    return response.content.decode().replace(csp_nonce(response), "<nonce>")


@pytest.mark.parametrize("path", ["/chat", "/chat/", f"/chat/{KEY}", f"/chat/{KEY}/", f"/chat/{KEY}?emails=off"])
def test_the_chat_page_is_the_shell_for_a_visitor_without_a_session(client, path):
    response = client.get(path, HTTP_HOST=HOST, HTTP_ACCEPT="text/html")
    assert response.status_code == 200
    _, me = json_block(response, "session-me")
    assert (me["user"], me["permissions"]) == (None, [])
    # The address names no business: the page learns whose it is, and where its calls go, from the door's block.
    _, door_block = json_block(response, "public-door")
    assert door_block == {"slug": A.key, "currency": "EUR", "currency_decimals": 2}
    assert "no-store" in response["Cache-Control"]


@pytest.mark.parametrize("path", ["/chat", f"/chat/{KEY}"])
def test_the_page_wears_the_look_of_the_business_s_published_website(client, monkeypatch, path):
    look = {"template": "bold", "mode": "dark"}
    monkeypatch.setattr(public_home, "look", lambda request: look if request.hub.slug == A.key else None)
    _, door_block = json_block(client.get(path, HTTP_HOST=HOST, HTTP_ACCEPT="text/html"), "public-door")
    assert door_block["look"] == look


def test_the_page_is_the_same_html_whatever_its_key(client):
    pages = [client.get(path, HTTP_HOST=HOST) for path in ("/chat", f"/chat/{KEY}", f"/chat/{OTHER_KEY}")]
    assert len({same_for_everyone(page) for page in pages}) == 1
    assert KEY not in same_for_everyone(pages[1])


@pytest.mark.parametrize("path", ["/chat", "/chat/", f"/chat/{KEY}", f"/chat/{KEY}/"])
def test_it_tells_the_next_site_nothing_and_is_not_indexed(client, path):
    response = client.get(path, HTTP_HOST=HOST)
    assert response["Referrer-Policy"] == "no-referrer"
    assert response["X-Robots-Tag"] == "noindex"
    head = re.search(r"<head>(.*?)</head>", response.content.decode(), re.S)
    assert head and '<meta name="robots" content="noindex">' in head.group(1)


def test_only_its_own_host_frames_it_the_website_s_window(client):
    response = client.get("/chat", HTTP_HOST=HOST)
    assert policy(response)["frame-ancestors"] == "'self'"
    assert response["X-Frame-Options"] == "SAMEORIGIN"


def test_a_signed_in_person_of_the_team_gets_the_customer_s_page_too(client, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    response = client.get("/chat", HTTP_HOST=HOST, HTTP_ACCEPT="text/html")
    assert response.status_code == 200
    _, door_block = json_block(response, "public-door")
    assert door_block["slug"] == A.key


def test_each_business_s_host_opens_its_own_page(client):
    _, door_block = json_block(client.get("/chat", HTTP_HOST=B_HOST), "public-door")
    assert door_block["slug"] == B.key


@pytest.mark.parametrize("path", ["/chat", f"/chat/{KEY}"])
def test_a_business_that_turned_the_chat_off_has_no_page(client, hub_a, path):
    turn_off(hub_a, "chat")
    response = client.get(path, HTTP_HOST=HOST, HTTP_ACCEPT="text/html")
    assert response.status_code == 404
    assert b"session-me" not in response.content


@pytest.mark.parametrize("path", ["/chat", f"/chat/{KEY}"])
def test_the_page_is_read_never_posted(path):
    assert Client().post(path, HTTP_HOST=HOST).status_code == 405


@pytest.mark.parametrize("path", [f"/p/{A.key}/chat", f"/p/{A.key}/chat/{KEY}"])
def test_its_old_address_under_the_door_s_prefix_is_gone(client, path):
    assert client.get(path, HTTP_HOST=HOST, HTTP_ACCEPT="text/html").status_code == 404


@pytest.mark.parametrize(
    "path",
    [
        "/chat/conversations",
        "/chat/settings",
        "/chat/entry",
        "/chat/bar",
        "/chat/window",
        f"/chat/{KEY[:-1]}",
        f"/chat/{KEY}x",
        f"/chat/{KEY}/more",
        f"/chat/{KEY[:-1]}!",
        "/CHAT",
        f"/Chat/{KEY}",
    ],
)
def test_no_other_path_under_chat_is_the_page_the_team_s_screens_stay_theirs(path):
    assert resolve(path).func is spa


@pytest.mark.parametrize("path", ["/chat", "/chat/", f"/chat/{KEY}", f"/chat/{KEY}/"])
def test_both_addresses_are_the_door_s(path):
    assert resolve(path).func is open_root_page


def test_its_calls_stay_under_the_door_s_prefix():
    assert resolve(f"/p/{A.key}/api/chat.public.send").func is call
    assert resolve(f"/p/{A.key}/book").func is open_page
