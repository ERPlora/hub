"""Where the website's links to the business's other pages go, the same for the published page, the editor's preview
and the pages that wear the site. How each app is asked (by its read's name, kept a minute) is in
``test_app_pages.py``."""

from apps.combo.tests.conftest import make_combo
from apps.online_booking.tests.conftest import make_page
from apps.website import other_pages
from apps.website.tests.conftest import HUB_DB, A
from apps.website.tests.test_services import run

pytestmark = HUB_DB

#: Its address on erplora.com, where a page painted for its own domain sends them.
OWN_ADDRESS = f"https://{A.key}.erplora.com/"


def every_page_there() -> None:
    make_combo("Menu of the day", is_published=True)
    make_page()
    run("chat.settings.update", {"open": True, "website_button": True})


def test_each_page_there_has_its_link():
    every_page_there()
    assert other_pages.links(A) == {"chat": "/chat", "menus": f"/p/{A.key}/menu", "book": f"/p/{A.key}/book"}


def test_a_website_on_its_own_domain_links_to_them_on_the_business_s_address():
    every_page_there()
    assert other_pages.links(A, OWN_ADDRESS) == {
        "chat": f"{OWN_ADDRESS}chat",
        "menus": f"{OWN_ADDRESS}p/{A.key}/menu",
        "book": f"{OWN_ADDRESS}p/{A.key}/book",
    }


def test_without_those_pages_there_are_no_links():
    make_combo("Menu of the day")
    make_page(is_enabled=False)
    assert other_pages.links(A) == {"chat": "", "menus": "", "book": ""}
