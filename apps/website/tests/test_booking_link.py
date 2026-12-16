"""«Book» on the published page: there while Online booking takes bookings (its page is on), labelled in the visitor's
language, in the bar after «Our menus» and first among the header's buttons of every template. How Online booking is
asked (by its read's name, kept a minute) is in ``test_app_pages.py``."""

import re

import pytest
from django.utils import translation

from apps.online_booking.tests.conftest import make_page
from apps.website import app_pages, booking_link
from apps.website.render import render_site
from apps.website.schemas import TEMPLATES
from apps.website.tests.conftest import HUB_DB, A, full_content
from apps.website.tests.test_render import calls_to_action

BOOK_URL = f"/p/{A.key}/book"
MENUS_URL = f"/p/{A.key}/menu"
BAR_LINK = re.compile(r"<a\b([^>]*\bdata-ep-book\b[^>]*)>(.*?)</a>", re.S)


def link() -> str:
    return app_pages.address(booking_link.PAGE, A)


# Whether there is a page to link to


@HUB_DB
def test_a_booking_page_that_takes_bookings_puts_the_link_to_it():
    make_page()
    assert link() == BOOK_URL


@HUB_DB
@pytest.mark.parametrize("row", ["switched off", "never set up"])
def test_without_a_booking_page_that_takes_bookings_there_is_no_link(row):
    if row == "switched off":
        make_page(is_enabled=False)
    assert link() == ""


def test_online_booking_is_asked_by_nobody_who_may_read_only_its_page():
    page = booking_link.PAGE
    assert (page.app, page.read, page.permission, page.path) == (
        "online_booking",
        "online_booking.public.page",
        "online_booking.public",
        "book",
    )


# What it says


@pytest.mark.parametrize(("lang", "label"), [("en", "Book"), ("es", "Reservar")])
def test_its_label_speaks_the_visitor_s_language(lang, label):
    with translation.override(lang):
        assert booking_link.view(BOOK_URL) == {"href": BOOK_URL, "label": label}


def test_without_an_address_there_is_no_link():
    assert booking_link.view("") == {}


# On the page


def page(template: str = "classic", lang: str = "en", book_url: str = BOOK_URL, **overrides) -> str:
    return render_site(
        template,
        {"palette": "ocean"},
        full_content(**overrides),
        lang,
        name="a",
        currency="EUR",
        catalog={},
        links={"menus": MENUS_URL, "book": book_url},
    )


def bar_links(html: str) -> list[tuple[str, str]]:
    return [
        (re.search(r'href="([^"]*)"', attributes).group(1), text.strip()) for attributes, text in BAR_LINK.findall(html)
    ]


def bar_of(html: str) -> str:
    return html[html.index('data-ep-section="topbar"') : html.index('data-ep-section="hero"')]


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_every_template_puts_book_in_the_bar_after_the_menus_and_before_the_sections(template):
    html = page(template)
    assert bar_links(html) == [(BOOK_URL, "Book")]
    bar = bar_of(html)
    assert bar.index("data-ep-menus") < bar.index("data-ep-book") < bar.index('href="#about"')
    assert "data-ep-book" in bar[bar.index('id="ws-nav"') :]


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_every_template_leads_the_header_s_buttons_with_book(template):
    ctas = [(href, label) for _classes, href, label in calls_to_action(page(template))]
    assert ctas == [(BOOK_URL, "Book"), ("https://wa.me/34600123456", "Chat on WhatsApp"), ("#location", "Find us")]


@pytest.mark.usefixtures("website_manifest")
def test_book_speaks_the_visitor_s_language():
    html = page(lang="es")
    assert bar_links(html) == [(BOOK_URL, "Reservar")]
    assert calls_to_action(html)[0][1:] == (BOOK_URL, "Reservar")


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_without_the_booking_address_the_page_has_no_book(template):
    html = page(template, book_url="")
    assert "data-ep-book" not in html and BOOK_URL not in html


@pytest.mark.usefixtures("website_manifest")
@pytest.mark.parametrize("template", TEMPLATES)
def test_with_every_section_hidden_the_page_still_offers_book(template):
    hidden = {"hidden": True}
    html = render_site(
        template,
        {"palette": "ocean"},
        full_content(about=hidden, catalog=hidden, gallery=hidden, reviews=hidden, contact=hidden, location=hidden),
        "en",
        name="a",
        currency="EUR",
        catalog={},
        links={"book": BOOK_URL},
    )
    assert bar_links(html) == [(BOOK_URL, "Book")]
    assert 'data-bs-target="#ws-nav"' in html
    assert [(href, label) for _classes, href, label in calls_to_action(html)] == [(BOOK_URL, "Book")]
