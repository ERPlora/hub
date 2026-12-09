"""The link to the menus' page on the published page: there while Menus and combos has a menu published (its page
exists), labelled «Our menus» in the visitor's language, in the bar and in the footer of every template."""

import re

import pytest
from django.utils import translation

from apps.combo.tests.conftest import make_combo
from apps.website import app_pages, menu_link
from apps.website.render import render_site
from apps.website.schemas import TEMPLATES
from apps.website.tests.conftest import HUB_DB, A, full_content

MENUS_URL = f"/p/{A.key}/menu"
LINK = re.compile(r"<a\b([^>]*\bdata-ep-menus\b[^>]*)>(.*?)</a>", re.S)


def link() -> str:
    return app_pages.address(menu_link.PAGE, A)


# Whether there is a page to link to


@HUB_DB
def test_a_published_menu_puts_the_link_to_the_menus_page():
    make_combo("Menu of the day", is_published=True)
    assert link() == MENUS_URL


@HUB_DB
def test_a_published_menu_the_till_does_not_offer_still_links_to_the_page_that_says_so():
    make_combo("Menu of the day", is_published=True, is_active=False)
    assert link() == MENUS_URL


@HUB_DB
def test_without_a_published_menu_there_is_no_link():
    make_combo("Menu of the day")
    assert link() == ""


@HUB_DB
def test_menus_and_combos_is_asked_by_nobody_who_may_read_only_its_page():
    assert (menu_link.PAGE.app, menu_link.PAGE.read, menu_link.PAGE.permission) == (
        "combo",
        "combo.public.menu",
        "combo.public",
    )


# What it says


@pytest.mark.parametrize(("lang", "label"), [("en", "Our menus"), ("es", "Nuestros menús")])
def test_its_label_speaks_the_visitor_s_language(lang, label):
    with translation.override(lang):
        assert menu_link.view(MENUS_URL) == {"href": MENUS_URL, "label": label}


def test_without_an_address_there_is_no_link():
    assert menu_link.view("") == {}


# On the page


def page(template: str = "classic", lang: str = "en", menus_url: str = MENUS_URL, **overrides) -> str:
    return render_site(
        template,
        {"palette": "ocean"},
        full_content(**overrides),
        lang,
        name="a",
        currency="EUR",
        catalog={},
        links={"menus": menus_url},
    )


def links(html: str) -> list[tuple[str, str]]:
    return [(re.search(r'href="([^"]*)"', attributes).group(1), text.strip()) for attributes, text in LINK.findall(html)]


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_every_template_links_to_the_menus_first_in_the_bar_and_in_the_footer(template):
    html = page(template)
    assert links(html) == [(MENUS_URL, "Our menus"), (MENUS_URL, "Our menus")]
    bar = html[html.index('data-ep-section="topbar"') : html.index('data-ep-section="hero"')]
    footer = html[html.index('data-ep-section="footer"') :]
    for part in (bar, footer):
        assert part.index("data-ep-menus") < part.index('href="#about"')


@pytest.mark.usefixtures("website_manifest")
def test_the_link_speaks_the_visitor_s_language():
    assert links(page(lang="es")) == [(MENUS_URL, "Nuestros menús"), (MENUS_URL, "Nuestros menús")]


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_without_the_menus_address_the_page_has_no_link(template):
    assert "data-ep-menus" not in page(template, menus_url="")


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_with_every_section_hidden_the_bar_still_opens_to_the_menus(template):
    hidden = {"hidden": True}
    html = page(
        template, about=hidden, catalog=hidden, gallery=hidden, reviews=hidden, contact=hidden, location=hidden
    )
    assert links(html) == [(MENUS_URL, "Our menus"), (MENUS_URL, "Our menus")]
    assert 'data-bs-target="#ws-nav"' in html
