"""The address of the menus' public page (COMBO-F16): ``/p/<slug>/menu`` on the host the request came by, read with the
menu by its builder and said by the assistant once a menu is published."""

from dataclasses import replace

from django.conf import settings
from django.test import RequestFactory

from apps.combo.queries.page import page_url

from .conftest import HOST, HUB_DB, A, B, ctx_for, make_combo, run

pytestmark = HUB_DB


def test_the_address_is_the_menus_page_on_the_host_the_request_came_by():
    ctx = replace(ctx_for(), request=RequestFactory().get("/", HTTP_HOST=HOST))
    assert page_url(ctx) == f"http://{HOST}/p/{A.key}/menu"


def test_without_a_request_it_is_the_business_s_own_address():
    assert page_url(ctx_for(scope=B)) == f"https://{B.key}.{settings.HUB_BASE_DOMAIN}/p/{B.key}/menu"


def test_the_builder_reads_it_with_the_menu():
    combo = make_combo("Menu of the day")
    read = run("combo.combo.get", {"id": str(combo.id)}, replace(ctx_for(), request=RequestFactory().get("/", HTTP_HOST=HOST)))
    assert read.page_url == f"http://{HOST}/p/{A.key}/menu"


def test_publishing_a_menu_answers_how_it_is_left_and_the_address_and_not_its_courses():
    """What whoever publishes needs to hear: the menu, whether it shows (on sale and on the till) and where; its courses
    and their choices are the builder's to read."""
    combo = make_combo("Menu of the day")
    published = run("combo.combo.set_published", {"id": str(combo.id), "is_published": True})
    assert published.model_dump() == {
        "id": combo.id,
        "name": "Menu of the day",
        "is_active": True,
        "is_published": True,
        "sellable": False,
        "page_url": f"https://{A.key}.{settings.HUB_BASE_DOMAIN}/p/{A.key}/menu",
    }
