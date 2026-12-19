"""The chat's button on the published page: there while the business's Chat is open and wants it, painted as a round
button with the chat's icon and no text, labelled for the business in the visitor's language, with «Chat» in the bar and
in the footer. On the business's address the button and the links open the chat page in the same window over the page,
a frame that loads it as the visitor nears them (``chat.ts``); on its own domain, where the chat page is not, they lead to the
page on its address. How Chat is asked (by its read's name, kept a minute) is in ``test_app_pages.py``."""

import re

import pytest
from django.utils import translation

from apps.chat.models import Settings
from apps.website import app_pages, chat_button
from apps.website.render import render_site
from apps.website.schemas import TEMPLATES
from apps.website.tests.conftest import HUB_DB, A, full_content

CHAT_URL = "/chat"
#: Its address on erplora.com, where a page painted for its own domain sends the chat.
OWN_ADDRESS = f"https://{A.key}.erplora.com/"
LINK = re.compile(r"<a\b([^>]*\bdata-ep-chat(?![-\w])[^>]*)>(.*?)</a>", re.S)
BUTTON = re.compile(r"<button\b([^>]*\bdata-ep-chat(?![-\w])[^>]*)>(.*?)</button>", re.S)
#: «Chat» in the bar and in the footer.
NAV = re.compile(r"<a\b([^>]*\bdata-ep-chat-link\b[^>]*)>(.*?)</a>", re.S)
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
        assert chat_button.view(CHAT_URL, name) == {"href": CHAT_URL, "label": label, "link": "Chat"}


@pytest.mark.parametrize(("lang", "close"), [("en", "Close"), ("es", "Cerrar")])
def test_in_a_window_it_names_the_address_of_the_window_s_page_and_its_own_close_button(lang, close):
    with translation.override(lang):
        said = chat_button.view(CHAT_URL, "Pepe's Bistro", window=True)
    # The chat page inside the website's window: its colours and letters, without the bar nor the footer.
    assert (said["href"], said["window"], said["frame"], said["close"]) == (CHAT_URL, True, f"{CHAT_URL}?embed=1", close)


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
    assert {"btn", "btn-primary", "rounded-circle", "pe-auto", "ws-chat"} <= classes(attributes)
    assert docked(html, BUTTON)
    # Bootstrap's ``shadow`` is !important: it would hide the button's focus ring (ws-chat draws both).
    assert "shadow" not in classes(attributes)
    assert re.fullmatch(r'\s*<span class="ws-icon ws-icon-chat[^"]*" aria-hidden="true"></span>\s*', inside)
    # Over everything else, as the page's last element.
    assert BUTTON.search(html).start() > html.index('data-ep-section="footer"')


def docked(html: str, button: re.Pattern) -> bool:
    """The button sits at the end of a strip fixed across the bottom of the screen that lets touches through: Bootstrap
    pads such a strip by the scrollbar its window hides (only one as wide as the page), so the button stays put."""
    found = re.search(r'<div class="([^"]*)">\s*$', html[: button.search(html).start()])
    return bool(found) and {"fixed-bottom", "d-flex", "justify-content-end", "pe-none", "ws-chat-dock"} <= set(
        found.group(1).split()
    )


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
    # One card: the window is only the frame's box, whose page paints the one header and its close button; the window's
    # own close button, over the frame's corner, is there until that page says it shows (chat.ts): one that never loads
    # does not trap the visitor.
    assert "modal-header" not in inside
    assert re.search(r'class="modal-content[^"]*\boverflow-hidden\b', inside)
    [close] = re.findall(r"<button\b[^>]*\bbtn-close\b[^>]*>", inside)
    assert 'data-bs-dismiss="modal"' in close and "data-ep-chat-close" in close
    assert ('aria-label="Close"' in close, 'title="Close"' in close) == (True, True)
    [frame] = re.findall(r"<iframe\b[^>]*>", inside)
    assert f'data-src="{CHAT_URL}?embed=1"' in frame
    assert 'title="Write to Pepe&#x27;s Bistro"' in frame
    assert " src=" not in frame
    assert LINK.findall(html) == []
    assert html.index("data-ep-chat-window") > html.index('data-ep-section="footer"')


def nav(html: str) -> list[tuple[str, str, str]]:
    """Where each «Chat» of the page leads, what it says and the part of the page it is in."""
    footer = html.index('data-ep-section="footer"')
    return [
        (re.search(r'href="([^"]*)"', attributes).group(1), text.strip(), "footer" if found.start() > footer else "bar")
        for found in NAV.finditer(html)
        for attributes, text in [found.groups()]
    ]


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_the_bar_and_the_footer_link_to_the_chat_opening_the_same_window(template):
    html = page(template)
    assert nav(html) == [(CHAT_URL, "Chat", "bar"), (CHAT_URL, "Chat", "footer")]
    for attributes, _ in NAV.findall(html):
        assert 'data-bs-toggle="modal"' in attributes
        assert 'data-bs-target="#ws-chat-window"' in attributes
        assert ('role="button"' in attributes, 'aria-haspopup="dialog"' in attributes) == (True, True)
    assert len(WINDOW.findall(html)) == 1
    assert html.count('id="ws-chat-window"') == 1
    bar = html[html.index('data-ep-section="topbar"') : html.index('data-ep-section="hero"')]
    assert bar.index("data-ep-chat-link") < bar.index('href="#about"')
    # On the website itself «Chat» is not the page on view: it reads like the links beside it, in the bar and the footer.
    in_bar, in_footer = (classes(attributes) for attributes, _ in NAV.findall(html))
    assert "nav-link" in in_bar and "active" not in in_bar
    assert "text-body-secondary" in in_footer and not {"text-body-emphasis", "fw-semibold"} & in_footer


@pytest.mark.usefixtures("website_manifest")
def test_the_links_say_chat_in_spanish_too():
    assert [text for _, text, _ in nav(page(lang="es"))] == ["Chat", "Chat"]


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_with_every_section_hidden_the_bar_still_opens_to_the_chat(template):
    hidden = {"hidden": True}
    content = full_content(about=hidden, catalog=hidden, gallery=hidden, reviews=hidden, contact=hidden, location=hidden)
    html = render_site(
        template, {"palette": "ocean"}, content, "en", name="a", currency="EUR", catalog={}, links={"chat": CHAT_URL}
    )
    assert nav(html) == [(CHAT_URL, "Chat", "bar"), (CHAT_URL, "Chat", "footer")]
    assert 'data-bs-target="#ws-nav"' in html


@pytest.mark.usefixtures("website_manifest")
def test_the_button_and_its_window_speak_the_visitor_s_language():
    html = page(lang="es")
    assert 'aria-label="Escribir a Pepe&#x27;s Bistro"' in BUTTON.findall(html)[0][0]
    [(window, _)] = WINDOW.findall(html)
    assert 'aria-label="Escribir a Pepe&#x27;s Bistro"' in window
    assert 'aria-label="Cerrar"' in html


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_on_its_own_domain_the_button_leads_to_the_chat_page_on_its_address_without_a_window(template):
    # There the chat page is another site's: framed, it would lose the cookie its calls send back.
    html = page(template, chat_url=f"{OWN_ADDRESS}chat", hub_address=OWN_ADDRESS)
    [(attributes, inside)] = LINK.findall(html)
    assert f'href="{OWN_ADDRESS}chat"' in attributes
    assert 'aria-label="Write to Pepe&#x27;s Bistro"' in attributes
    assert {"btn", "rounded-circle", "pe-auto", "ws-chat"} <= classes(attributes)
    assert docked(html, LINK)
    assert re.fullmatch(r'\s*<span class="ws-icon ws-icon-chat[^"]*" aria-hidden="true"></span>\s*', inside)
    assert (BUTTON.findall(html), WINDOW.findall(html), "<iframe" in html) == ([], [], False)
    own = f"{OWN_ADDRESS}chat"
    assert nav(html) == [(own, "Chat", "bar"), (own, "Chat", "footer")]
    assert "data-bs-toggle=\"modal\"" not in html


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_without_the_chat_s_address_the_page_has_no_button(template):
    html = page(template, chat_url="")
    assert ("data-ep-chat" in html, "<iframe" in html) == (False, False)
