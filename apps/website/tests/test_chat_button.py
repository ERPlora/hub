"""The chat's button on the published page: there while the business's Chat is open and wants it, painted as a round
button with the chat's icon and no text, labelled for the business in the visitor's language. On the business's address
it opens the chat page in a window over the page, a frame that loads it the first time the window opens; on its own
domain, where the chat page is not, it leads to the page on its address. How Chat is asked (by its read's name, kept a
minute) is in ``test_app_pages.py``."""

import re

import pytest
from django.utils import translation

from apps.chat.models import Settings
from apps.website import app_pages, chat_button
from apps.website.render import render_site
from apps.website.schemas import TEMPLATES
from apps.website.tests.conftest import HUB_DB, A, full_content

CHAT_URL = f"/p/{A.key}/chat"
#: Its address on erplora.com, where a page painted for its own domain sends the chat.
OWN_ADDRESS = f"https://{A.key}.erplora.com/"
LINK = re.compile(r"<a\b([^>]*\bdata-ep-chat\b[^>]*)>(.*?)</a>", re.S)
BUTTON = re.compile(r"<button\b([^>]*\bdata-ep-chat\b[^>]*)>(.*?)</button>", re.S)
WINDOW = re.compile(r"<div\b([^>]*\bdata-ep-chat-window\b[^>]*)>(.*)</div>", re.S)


def button() -> str:
    return app_pages.address(chat_button.PAGE, A)


# Whether Chat wants its button


@HUB_DB
def test_an_open_chat_with_its_switch_on_shows_the_button():
    Settings.objects.create(website_button=True)
    assert button() == CHAT_URL


@HUB_DB
@pytest.mark.parametrize(
    "row", [None, {}, {"website_button": False}, {"is_open": False, "website_button": True}],
    ids=["never set up", "saved with the switch as it starts", "switched off", "closed"],
)  # fmt: skip
def test_no_button_until_switched_on_nor_with_the_chat_closed(row):
    if row is not None:
        Settings.objects.create(**row)
    assert button() == ""


def test_chat_is_asked_by_nobody_who_may_read_only_its_page():
    assert (chat_button.PAGE.app, chat_button.PAGE.read, chat_button.PAGE.permission) == (
        "chat",
        "chat.public.page",
        "chat.public",
    )


# What it says


@pytest.mark.parametrize(
    ("lang", "name", "label"),
    [
        ("en", "Pepe's Bistro", "Write to Pepe's Bistro"),
        ("es", "Pepe's Bistro", "Escribir a Pepe's Bistro"),
        ("en", "", "Write to us"),
        ("es", "", "Escríbenos"),
    ],
)
def test_its_label_names_the_business_in_the_visitor_s_language(lang, name, label):
    with translation.override(lang):
        assert chat_button.view(CHAT_URL, name) == {"href": CHAT_URL, "label": label}


@pytest.mark.parametrize(("lang", "close"), [("en", "Close"), ("es", "Cerrar")])
def test_in_a_window_it_names_the_window_s_close_button_too(lang, close):
    with translation.override(lang):
        said = chat_button.view(CHAT_URL, "Pepe's Bistro", window=True)
    assert (said["href"], said["window"], said["close"]) == (CHAT_URL, True, close)


def test_without_an_address_there_is_no_button():
    assert chat_button.view("", "Pepe's Bistro") == {}
    assert chat_button.view("", "Pepe's Bistro", window=True) == {}


# On the page


def page(template: str = "classic", lang: str = "en", chat_url: str = CHAT_URL, hub_address: str = "") -> str:
    return render_site(
        template,
        {"palette": "ocean"},
        full_content(),
        lang,
        name="a",
        currency="EUR",
        catalog={},
        hub_address=hub_address,
        links={"chat": chat_url},
    )


def classes(attributes: str) -> set[str]:
    return set(re.search(r'class="([^"]*)"', attributes).group(1).split())


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_every_template_paints_a_round_button_at_the_bottom_right_with_the_chat_icon_and_no_text(template):
    html = page(template)
    [(attributes, inside)] = BUTTON.findall(html)
    assert 'type="button"' in attributes
    assert 'aria-label="Write to Pepe&#x27;s Bistro"' in attributes
    assert 'title="Write to Pepe&#x27;s Bistro"' in attributes
    assert {"btn", "btn-primary", "rounded-circle", "position-fixed", "bottom-0", "end-0", "ws-chat"} <= classes(attributes)
    # Bootstrap's ``shadow`` is !important: it would hide the button's focus ring (ws-chat draws both).
    assert "shadow" not in classes(attributes)
    assert re.fullmatch(r'\s*<span class="ws-icon ws-icon-chat[^"]*" aria-hidden="true"></span>\s*', inside)
    # Over everything else, as the page's last element.
    assert html.index("data-ep-chat") > html.index('data-ep-section="footer"')


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_the_button_opens_the_chat_page_in_a_window_whose_frame_waits_to_load_it(template):
    # By Bootstrap's data attributes, without a script on the page: its bundle loads the frame the first time it opens.
    html = page(template)
    [(attributes, _)] = BUTTON.findall(html)
    assert 'data-bs-toggle="modal"' in attributes
    assert 'data-bs-target="#ws-chat-window"' in attributes
    assert 'aria-haspopup="dialog"' in attributes
    [(window, inside)] = WINDOW.findall(html)
    assert 'id="ws-chat-window"' in window
    assert {"modal", "fade", "ws-chat-window"} <= classes(window)
    assert 'aria-label="Write to Pepe&#x27;s Bistro"' in window
    assert re.search(r'class="modal-dialog[^"]*\bmodal-fullscreen-sm-down\b', inside)
    [close] = re.findall(r"<button\b[^>]*\bbtn-close\b[^>]*>", inside)
    assert 'data-bs-dismiss="modal"' in close
    assert ('aria-label="Close"' in close, 'title="Close"' in close) == (True, True)
    [frame] = re.findall(r"<iframe\b[^>]*>", inside)
    assert f'data-src="{CHAT_URL}"' in frame
    assert 'title="Write to Pepe&#x27;s Bistro"' in frame
    assert " src=" not in frame
    assert LINK.findall(html) == []
    assert html.index("data-ep-chat-window") > html.index('data-ep-section="footer"')


@pytest.mark.usefixtures("website_manifest")
def test_the_button_and_its_window_speak_the_visitor_s_language():
    html = page(lang="es")
    assert 'aria-label="Escribir a Pepe&#x27;s Bistro"' in BUTTON.findall(html)[0][0]
    assert 'aria-label="Cerrar"' in html


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_on_its_own_domain_the_button_leads_to_the_chat_page_on_its_address_without_a_window(template):
    # There the chat page is another site's: framed, it would lose the cookie its calls send back.
    html = page(template, chat_url=f"{OWN_ADDRESS}p/{A.key}/chat", hub_address=OWN_ADDRESS)
    [(attributes, inside)] = LINK.findall(html)
    assert f'href="{OWN_ADDRESS}p/{A.key}/chat"' in attributes
    assert 'aria-label="Write to Pepe&#x27;s Bistro"' in attributes
    assert {"btn", "rounded-circle", "position-fixed", "ws-chat"} <= classes(attributes)
    assert re.fullmatch(r'\s*<span class="ws-icon ws-icon-chat[^"]*" aria-hidden="true"></span>\s*', inside)
    assert (BUTTON.findall(html), WINDOW.findall(html), "<iframe" in html) == ([], [], False)


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_without_the_chat_s_address_the_page_has_no_button(template):
    html = page(template, chat_url="")
    assert ("data-ep-chat" in html, "<iframe" in html) == (False, False)
