"""The chat's button on the published page: asked of Chat by its read's name, kept a minute, and painted as a round
button with the chat's icon and no text, labelled for the business in the visitor's language."""

import re
from types import SimpleNamespace

import pytest
from django.utils import translation
from live.errors import AppInactive
from live.operations import registry

from apps.chat.models import Settings
from apps.email_inbox.tests.conftest import make_account
from apps.website import chat_button
from apps.website.render import Brand, render_site
from apps.website.schemas import TEMPLATES
from apps.website.tests.conftest import HUB_DB, A, full_content, later

PAGE = "chat.public.page"
CHAT_URL = f"/p/{A.key}/chat"
BUTTON = re.compile(r"<a\b([^>]*\bdata-ep-chat\b[^>]*)>(.*?)</a>", re.S)


class Refusing:
    input = dict

    def __call__(self, ctx, data):
        raise AppInactive("The chat is not on in this business.")


class Recording:
    input = dict

    def __init__(self) -> None:
        self.contexts = []

    def __call__(self, ctx, data):
        self.contexts.append(ctx)
        return SimpleNamespace(website_button=True)


# Whether Chat wants its button


@HUB_DB
def test_an_open_chat_with_its_switch_on_shows_the_button():
    Settings.objects.create(account=make_account())
    assert chat_button.shown(A) is True


@HUB_DB
@pytest.mark.parametrize("row", ["switched off", "closed", "never set up"])
def test_no_button_with_the_switch_off_or_the_chat_closed(row):
    if row == "switched off":
        Settings.objects.create(account=make_account(), website_button=False)
    elif row == "closed":
        Settings.objects.create()
    assert chat_button.shown(A) is False


@HUB_DB
def test_no_button_with_the_chat_off_in_the_business(monkeypatch):
    Settings.objects.create(account=make_account())
    real = chat_button.active_apps
    monkeypatch.setattr(chat_button, "active_apps", lambda scope: real(scope) - {"chat"})
    assert chat_button.shown(A) is False


@HUB_DB
def test_no_button_without_the_chat_s_read(monkeypatch):
    monkeypatch.delitem(registry, PAGE)
    assert chat_button.shown(A) is False


@HUB_DB
def test_no_button_when_the_chat_answers_it_is_not_on(monkeypatch):
    monkeypatch.setitem(registry, PAGE, Refusing())
    assert chat_button.shown(A) is False


@HUB_DB
def test_chat_is_asked_by_nobody_who_may_read_only_its_page(monkeypatch):
    page = Recording()
    monkeypatch.setitem(registry, PAGE, page)
    assert chat_button.shown(A) is True
    [ctx] = page.contexts
    assert (ctx.scope, ctx.actor, ctx.permissions) == (A, None, frozenset({"chat.public"}))


@HUB_DB
def test_the_answer_is_kept_a_minute_then_asked_again(monkeypatch):
    settings = Settings.objects.create(account=make_account())
    assert chat_button.shown(A) is True
    settings.website_button = False
    settings.save()
    later(monkeypatch, 50)
    assert chat_button.shown(A) is True
    later(monkeypatch, 61)
    assert chat_button.shown(A) is False


# Where it goes


def test_on_the_business_s_address_it_opens_the_chat_page_there():
    assert chat_button.href(A.key) == CHAT_URL


def test_on_the_business_s_own_domain_it_opens_the_chat_page_on_its_erplora_address():
    assert chat_button.href(A.key, "https://tenant-a.erplora.com/") == "https://tenant-a.erplora.com/p/tenant-a/chat"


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


def test_without_an_address_there_is_no_button():
    assert chat_button.view("", "Pepe's Bistro") == {}


# On the page


def page(template: str = "classic", lang: str = "en", chat_url: str = CHAT_URL) -> str:
    return render_site(
        template,
        {"palette": "ocean"},
        full_content(),
        lang,
        brand=Brand("a"),
        currency="EUR",
        catalog={},
        chat_url=chat_url,
    )


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_every_template_paints_a_round_button_at_the_bottom_right_with_the_chat_icon_and_no_text(template):
    html = page(template)
    [(attributes, inside)] = BUTTON.findall(html)
    assert f'href="{CHAT_URL}"' in attributes
    assert 'aria-label="Write to Pepe&#x27;s Bistro"' in attributes
    assert 'title="Write to Pepe&#x27;s Bistro"' in attributes
    classes = set(re.search(r'class="([^"]*)"', attributes).group(1).split())
    assert {"btn", "btn-primary", "rounded-circle", "position-fixed", "bottom-0", "end-0", "ws-chat"} <= classes
    # Bootstrap's ``shadow`` is !important: it would hide the button's focus ring (ws-chat draws both).
    assert "shadow" not in classes
    assert re.fullmatch(r'\s*<span class="ws-icon ws-icon-chat[^"]*" aria-hidden="true"></span>\s*', inside)
    # Over everything else, as the page's last element.
    assert html.index("data-ep-chat") > html.index('data-ep-section="footer"')


@pytest.mark.usefixtures("website_manifest")
def test_the_button_speaks_the_visitor_s_language():
    assert 'aria-label="Escribir a Pepe&#x27;s Bistro"' in page(lang="es")


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_without_the_chat_s_address_the_page_has_no_button(template):
    assert "data-ep-chat" not in page(template, chat_url="")
