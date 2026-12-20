"""The published website wearing another public page with a bundle of its own (``public_home.wear``, the chat page):
the site's document, palette, letters and mode around the page's script and its ``<main data-ep-page>``, between the
site's own bar and footer as its template paints them, whose sections lead back to the site and whose «Chat» is the
page itself, marked; inside the site's window (``embed``) only its colours and letters, without the bar nor the footer.
"""

import re

import pytest
from django.test import RequestFactory
from django.utils.safestring import mark_safe

from apps.website import public_home
from apps.website.schemas import TEMPLATES
from apps.website.tests.conftest import HOST, HUB_DB, WEBSITE_JS
from apps.website.tests.test_public_home import open_chat, publish, run
from base.tenancy.context import use_hub

pytestmark = [HUB_DB, pytest.mark.usefixtures("website_manifest")]

#: What base hands the site to put in the page's head: its own rendered HTML.
HEAD = mark_safe('<script id="public-door" type="application/json">{}</script>')


def worn(hub, *, embed: bool = False, language: str = "en") -> str | None:
    request = RequestFactory().get("/chat", HTTP_HOST=HOST)
    request.hub, request.LANGUAGE_CODE = hub, language
    with use_hub(hub):
        return public_home.wear(request, HEAD, embed=embed)


def sections_of(page: str) -> list[str]:
    return re.findall(r'data-ep-section="([^"]+)"', page)


def test_the_page_wears_the_site_s_bar_and_footer_around_its_own_script(hub_a):
    open_chat()
    publish("modern")
    page = worn(hub_a)
    assert HEAD in page and WEBSITE_JS not in page
    assert sections_of(page) == ["topbar", "footer"]
    assert re.search(r'<body class="ws-modern\b', page)
    assert re.search(r'<main\b[^>]*\bdata-ep-page\b[^>]*></main>', page)
    # The site's palette and letters, in its mode («auto» paints light first, then follows the device).
    assert '<html lang="en" data-bs-theme="light" data-ep-mode="auto">' in page
    assert "--bs-primary:" in page and "--ws-text-font:" in page
    # Its sections lead back to the site; «Log in» is its own.
    assert 'href="/#about"' in page and 'href="#about"' not in page
    assert 'href="/auth/login"' in page


def test_its_chat_link_is_the_page_itself_marked_and_there_is_no_round_button(hub_a):
    open_chat()
    publish()
    page = worn(hub_a)
    links = re.findall(r"<a\b[^>]*\bdata-ep-chat-link\b[^>]*>", page)
    assert len(links) == 2
    assert all('href="/chat"' in link and 'aria-current="page"' in link for link in links)
    assert not re.search(r"\bdata-ep-chat(?![-\w])", page)
    assert "<iframe" not in page


def test_in_the_footer_its_chat_link_reads_apart_from_the_others_as_in_the_bar(hub_a):
    # The bar's links mark the page on view with Bootstrap's `active`; the footer's are plain links, which it does not
    # paint: there the page on view takes the text's own colour, in semibold, where the others are secondary.
    open_chat()
    publish()
    page = worn(hub_a)
    footer = page[page.index('data-ep-section="footer"') :]
    links = re.findall(r'<a class="([^"]*)" href="([^"]*)"', footer)
    [here] = [classes.split() for classes, href in links if href == "/chat"]
    assert {"text-body-emphasis", "fw-semibold"} <= set(here) and "text-body-secondary" not in here
    others = [classes.split() for classes, href in links if href.startswith("/#")]
    assert others and all("text-body-secondary" in classes for classes in others)
    bar = page[page.index('data-ep-section="topbar"') : page.index('data-ep-section="footer"')]
    assert re.search(r'<a class="nav-link[^"]*\bactive\b[^"]*" href="/chat"', bar)


def test_inside_the_site_s_window_only_its_colours_and_letters(hub_a):
    run("website.site.save", {"template": "bold", "theme": {"palette": "forest", "mode": "dark"}, "content": {}})
    run("website.site.publish")
    page = worn(hub_a, embed=True)
    assert sections_of(page) == []
    assert HEAD in page and WEBSITE_JS not in page
    assert '<html lang="en" data-bs-theme="dark" data-ep-mode="dark">' in page
    assert re.search(r'<body class="ws-bold\b', page)
    # The window's page fills it, whatever a script adds to the body after it (Google's badge).
    assert re.search(r'<main\b[^>]*\bdata-ep-page="fill"[^>]*></main>', page)


@pytest.mark.parametrize("template", sorted(TEMPLATES))
def test_every_template_wears_it(hub_a, template):
    publish(template)
    page = worn(hub_a)
    assert sections_of(page) == ["topbar", "footer"]
    assert f'data-ep-template="{template}"' in page


def test_it_speaks_the_page_s_language(hub_a):
    publish()
    assert "Entrar" in worn(hub_a, language="es")


def test_without_a_publication_it_wears_nothing(hub_a):
    assert worn(hub_a) is None
