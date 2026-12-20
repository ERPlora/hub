"""A page of the public door with a bundle of its own (``public_entries`` of its app), served instead of the SPA's shell:
today the chat's. Its HTML names the page's entry of the Vite build, under the shell's nonce, with the SDK's config and
the door's block; it sets the CSRF cookie its calls send back and is never cached. While the business publishes its
website, the website wears it (its bar, footer, colours and letters, or only its colours and letters inside its own
window, ``?embed=1``); without one it is a neutral page that follows the device's light or dark.
"""

import json
import re

import pytest

from base import public_home
from base.public_page import EMBED_PARAM
from base.tenancy.tests.business import HOST, HUB_DB, A
from base.tests.test_spa import csp_nonce, json_block

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

CHAT_ENTRY_JS = "/static/spa/assets/chat-page-abc123.js"


def data_block(html: str, block_id: str) -> dict:
    """The JSON of the page's data block ``block_id`` (Django's ``json_script``: data, never run, so no nonce)."""
    match = re.search(rf'<script id="{block_id}" type="application/json">(.*?)</script>', html, re.S)
    assert match, f"no {block_id} block"
    return json.loads(match.group(1))


def worn_by(monkeypatch, answer):
    """``public_home.wear`` answers ``answer(head, embed)``; the calls it got are kept."""
    calls = []

    def wear(request, head, *, embed):
        calls.append({"slug": request.hub.slug, "head": head, "embed": embed})
        return answer(head, embed)

    monkeypatch.setattr(public_home, "wear", wear)
    return calls


def test_the_chat_page_is_its_own_light_page_not_the_spa(client):
    response = client.get("/chat", HTTP_HOST=HOST, HTTP_ACCEPT="text/html")
    page = response.content.decode()
    nonce = csp_nonce(response)
    assert f'<script type="module" src="{CHAT_ENTRY_JS}" nonce="{nonce}"></script>' in page
    assert "assets/main-abc123.js" not in page
    assert "session-me" not in page
    config = data_block(page, "spa-config")
    # Its browser asks for no language: Spanish.
    assert config["csrfCookieName"] == "csrftoken" and config["lang"] == "es"
    door = data_block(page, "public-door")
    assert door["slug"] == A.key
    assert re.search(r"<main[^>]*\bdata-ep-page\b[^>]*></main>", page)
    assert "no-store" in response["Cache-Control"]
    assert "csrftoken" in response.cookies


def test_without_a_published_website_it_is_a_neutral_page_that_follows_the_device(client, monkeypatch):
    worn_by(monkeypatch, lambda head, embed: None)
    page = client.get("/chat", HTTP_HOST=HOST, HTTP_ACCEPT_LANGUAGE="es").content.decode()
    assert re.search(r'<html lang="es" data-bs-theme="light" data-ep-mode="auto">', page)
    # The page fills the screen, whatever a script adds to the body after it (Google's badge).
    assert '<main data-ep-page="fill"></main>' in page
    assert '<meta name="color-scheme" content="light dark">' in page
    assert "<style" not in page
    # The Hub's own icons, as the SPA's: the browser asks nobody for /favicon.ico.
    assert re.search(r'<link rel="icon" href="/static/[^"]*favicon[^"]*" sizes="any">', page)


@pytest.mark.parametrize(("path", "embed"), [("/chat", False), (f"/chat?{EMBED_PARAM}=1", True), ("/chat?embed=0", False)])
def test_a_published_website_wears_the_page_and_its_window_only_its_colours(client, monkeypatch, path, embed):
    calls = worn_by(monkeypatch, lambda head, embed: f"<!doctype html><html><head>{head}</head><body>worn</body></html>")
    response = client.get(path, HTTP_HOST=HOST)
    page = response.content.decode()
    assert "<body>worn</body>" in page
    [call] = calls
    assert (call["slug"], call["embed"]) == (A.key, embed)
    # What the website puts in its head: the page's entry and blocks, with the response's own nonce.
    assert f'src="{CHAT_ENTRY_JS}" nonce="{csp_nonce(response)}"' in call["head"]
    assert 'id="public-door"' in call["head"] and 'id="spa-config"' in call["head"]
    assert "csrftoken" in response.cookies


def test_a_page_without_an_entry_of_its_own_is_still_the_shell(client):
    response = client.get(f"/p/{A.key}/book", HTTP_HOST=HOST)
    assert "assets/main-abc123.js" in response.content.decode()
    json_block(response, "session-me")
