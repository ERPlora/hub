"""The website's provider of ``base.public_home``: ``/`` of a hub with a published site, for a visitor without a
session, end to end through the Hub's middleware.

The page is rendered once per publication, language and deploy and kept (``website:home:…``); it carries no cookie,
no nonce and a CSP of its own; the browser may keep it a minute. Without a live publication ``/`` jumps to the SaaS's
login, and a session always gets the shell.
"""

import re
from datetime import UTC, datetime

import pytest
from django.core.cache import cache
from django.db import connections
from django.test import RequestFactory
from django.test.utils import CaptureQueriesContext
from live.operations import get

from apps.combo.tests.conftest import make_combo
from apps.online_booking.tests.conftest import make_page
from apps.website import public_home
from apps.website.models import Site
from apps.website.queries.public import page_cache_key
from apps.website.render import local_day
from apps.website import reviews
from apps.website.look import LETTERS
from apps.website.palettes import resolve
from apps.website.tests.conftest import (
    HOST,
    HUB_DB,
    NAMELESS,
    PLACE_ID,
    WEBSITE_JS,
    A,
    B,
    ctx_for,
    full_content,
    google_reviews,
    later,
    page_names,
)
from base.models import Hub
from base.tenancy.context import current_alias, use_hub
from base.tests.test_middleware import jump_target
from base.tests.test_spa import json_block

pytestmark = [HUB_DB, pytest.mark.usefixtures("website_manifest")]

HTML = "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
SAAS = "http://localhost:8001"
#: The addresses of business A and of business B on the Hub, as a visitor's browser asks for them.
A_HOST = f"{HOST}:8000"
B_HOST = f"{B.key}.localhost:8000"


@pytest.fixture(autouse=True)
def saas(settings):
    settings.SAAS_URL = SAAS


def run(name: str, data: dict | None = None, ctx=None):
    op = get(name)
    return op(ctx or ctx_for(), op.input(**(data or {})))


def publish(template="classic", ctx=None, **overrides):
    content = full_content(**overrides)
    run("website.site.save", {"template": template, "theme": {"palette": "forest"}, "content": content}, ctx)
    return run("website.site.publish", ctx=ctx)


def visit(client, method="get", language="en", host=A_HOST, **headers):
    return getattr(client, method)("/", HTTP_HOST=host, HTTP_ACCEPT=HTML, HTTP_ACCEPT_LANGUAGE=language, **headers)


def jumps_to_the_login(response) -> bool:
    # The hub's jump page, on to /auth/login and erplora.com's sign-in (base.auth_views.jump_page), not the website.
    return jump_target(response).startswith("/auth/login?next=")


def test_an_anonymous_visitor_gets_the_published_site_on_the_root_with_a_nonce_free_csp_and_no_cookie(client):
    publish(about={"hidden": True})
    response = visit(client)
    assert response.status_code == 200
    assert response["Content-Type"] == "text/html; charset=utf-8"
    page = response.content.decode()
    assert "Fresh food every day" in page and 'href="/auth/login"' in page and "Log in" in page
    assert "We cook" not in page
    assert f'src="{WEBSITE_JS}"' in page
    csp = response["Content-Security-Policy"]
    assert "script-src 'self';" in csp and "frame-ancestors 'none'" in csp
    assert "nonce" not in csp and "strict-dynamic" not in csp and "trusted-types" not in csp
    assert "nonce" not in page
    assert not response.cookies and "Set-Cookie" not in response.headers
    assert response["Cache-Control"] == "public, max-age=60"
    assert "Accept-Language" in response["Vary"]


def test_the_page_varies_on_the_cookie_so_a_browser_never_shows_it_to_whoever_just_signed_in(client):
    # «Sign in» comes back to ``/`` with a session: the minute the browser may keep the visitor's page must not
    # answer that request (the shell must).
    publish()
    response = visit(client)
    assert {value.strip() for value in response["Vary"].split(",")} >= {"Accept-Language", "Cookie"}
    assert response["Cache-Control"] == "public, max-age=60"
    # The page says so itself, whether or not a middleware read the session on the way.
    request = RequestFactory().get("/", HTTP_HOST=A_HOST, HTTP_ACCEPT_LANGUAGE="en")
    request.hub = Hub.objects.get(slug=A.key)
    own = public_home.respond(request)
    assert {value.strip() for value in own["Vary"].split(",")} == {"Accept-Language", "Cookie"}


def test_head_answers_the_same_page(client):
    publish()
    assert visit(client, method="head").status_code == 200


def test_chat_on_whatsapp_opens_the_business_s_number_written_without_its_country_code(client):
    """«600 000 111», as a business in Spain writes it, is the chat with +34 600 000 111, in the header and in Contact."""
    Hub.objects.filter(slug=A.key).update(country="ES")
    publish(contact={"whatsapp": "600 000 111"})
    page = visit(client).content.decode()
    assert page.count('href="https://wa.me/34600000111"') == 2
    assert "wa.me/600000111" not in page


def test_the_page_speaks_the_visitors_language_and_each_language_is_kept_apart(client):
    publish()
    assert "Entrar" in visit(client, language="es-ES,es;q=0.9").content.decode()
    assert "Log in" in visit(client, language="en-GB").content.decode()
    # A language the Hub does not speak gets Spanish, the businesses' language.
    assert "Entrar" in visit(client, language="de").content.decode()
    assert cache.get(page_cache_key(A.key, 1, "es", local_day(""), "EUR")) is not None
    assert cache.get(page_cache_key(A.key, 1, "en", local_day(""), "EUR")) is not None


def test_a_search_engine_asking_for_no_language_reads_the_page_in_spanish(client):
    publish()
    page = client.get("/", HTTP_HOST=A_HOST, HTTP_ACCEPT=HTML).content.decode()
    assert '<html lang="es"' in page and "Entrar" in page and "Log in" not in page
    assert '<html lang="en"' in visit(client, language="en").content.decode()


def test_the_page_is_rendered_once_per_publication_and_a_new_one_shows_at_once(client, django_capture_on_commit_callbacks):
    publish()
    assert "Fresh food every day" in visit(client).content.decode()
    # Nobody but a publication changes what is kept: a row edited by hand waits for the next one.
    Site.objects.update(published_content={**Site.objects.get().published_content, "template": "bold"})
    assert "ws-classic" in visit(client).content.decode()
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        publish(template="minimal", hero={"title": "New season"})
    page = visit(client).content.decode()
    assert "ws-minimal" in page and "New season" in page


def test_a_new_publication_shows_even_where_the_old_page_was_not_dropped(client):
    # A page kept where the COMMIT's drop never reached (the process died before it) is never served: the version in
    # the key alone keeps it out. Here no on_commit runs, so nothing drops the first page.
    publish()
    assert "ws-classic" in visit(client).content.decode()
    publish(template="bold", hero={"title": "New season"})
    page = visit(client).content.decode()
    assert "ws-bold" in page and "New season" in page


def test_a_new_deploy_renders_the_page_again_for_its_bundle(client, settings):
    publish()
    settings.APP_VERSION = "abc"
    visit(client)
    assert cache.get(page_cache_key(A.key, 1, "en", local_day(""), "EUR")) is not None
    settings.APP_VERSION = "def"
    assert cache.get(page_cache_key(A.key, 1, "en", local_day(""), "EUR")) is None


def test_the_page_prices_in_the_business_s_currency_and_follows_a_change_of_its_country(client):
    # flow: website-business-currency — the kept page is the currency's too: a business whose country (hence its
    # currency) changes on erplora.com is never shown the old one until the page expires.
    from apps.service.models.catalog import Service

    Service.objects.create(name="Cut", price=1500, duration_minutes=30)
    Hub.objects.filter(slug=A.key).update(country="ES")
    publish()
    assert "€15.00" in visit(client).content.decode()
    Hub.objects.filter(slug=A.key).update(country="PL")
    page = visit(client).content.decode()
    assert "PLN\xa015.00" in page and "€" not in page
    assert cache.get(page_cache_key(A.key, 1, "en", local_day(""), "PLN")) is not None


def test_a_page_that_names_nobody_goes_by_the_business_s_name_and_follows_a_change_of_it(client):
    # flow: WEBSITE-F10 — with «Business name» empty the page is the business's as erplora.com registered it (Settings ›
    # Business), never the slug of its address (hub#2084); a new name there is never hidden behind the kept page.
    Hub.objects.filter(slug=A.key).update(name="Salón Aurora")
    publish(**NAMELESS)
    assert page_names(visit(client).content.decode()) == ["Salón Aurora"] * 4
    Hub.objects.filter(slug=A.key).update(name="Salón Boreal")
    assert page_names(visit(client).content.decode()) == ["Salón Boreal"] * 4


def test_a_business_without_a_name_goes_by_its_address(client):
    # A demo has no business on erplora.com, hence no name: its page goes by the slug of its address, never by nothing.
    publish(**NAMELESS)
    assert page_names(visit(client).content.decode()) == [A.key] * 4


def test_the_name_written_in_the_bar_is_the_one_the_page_goes_by(client):
    Hub.objects.filter(slug=A.key).update(name="Salón Aurora")
    publish(topbar={"name": "Aurora Peluqueros", "logo": None}, hero={"title": "", "tagline": ""})
    assert page_names(visit(client).content.decode()) == ["Aurora Peluqueros"] * 4


def test_a_visit_served_from_the_cache_opens_no_transaction_of_its_own(client):
    # flow: website-business-currency — the currency of the kept page is the registry row's the host already loaded
    # (`request.hub`'s country, what `base.business.get` answers), never an operation of its own per visitor: a hub's
    # transactions are counted per plan (hub-tenancy), and a page served from the cache must cost what it cost before.
    from apps.service.models.catalog import Service

    Service.objects.create(name="Cut", price=1500, duration_minutes=30)
    Hub.objects.filter(slug=A.key).update(country="PL")
    publish()
    assert "PLN" in visit(client).content.decode()
    # Counted on control's connection and on the business's own, where the website's rows are.
    with (
        CaptureQueriesContext(connections["default"]) as on_control,
        CaptureQueriesContext(connections[current_alias()]) as on_the_business,
    ):
        assert "PLN" in visit(client).content.decode()
    statements = [query["sql"] for query in on_control.captured_queries + on_the_business.captured_queries]
    assert not any("SET TRANSACTION" in statement or "SAVEPOINT" in statement for statement in statements), statements
    # The host's row, then the live check (`is_published` and `respond`, each the row's id and the publication).
    assert len(statements) <= 5, statements


def today_row(page: str) -> str:
    return re.search(r'<li\b[^>]*aria-current="date"[^>]*>(.*?)</li>', page, re.S).group(1)


def test_the_page_marks_today_in_the_hubs_time_zone_and_keeps_each_day_apart(client, monkeypatch):
    Hub.objects.filter(slug=A.key).update(timezone="America/New_York")
    publish()
    # 2026-10-19 02:30 UTC is still Sunday in New York: the kept page is Sunday's; at 14:00 UTC it is Monday's.
    monkeypatch.setattr("django.utils.timezone.now", lambda: datetime(2026, 10, 19, 2, 30, tzinfo=UTC))
    assert "Sunday" in today_row(visit(client).content.decode())
    monkeypatch.setattr("django.utils.timezone.now", lambda: datetime(2026, 10, 19, 14, 0, tzinfo=UTC))
    assert "Monday" in today_row(visit(client).content.decode())
    assert cache.get(page_cache_key(A.key, 1, "en", "sun", "EUR")) is not None
    assert cache.get(page_cache_key(A.key, 1, "en", "mon", "EUR")) is not None


def test_without_a_publication_the_root_jumps_to_the_login(client):
    run("website.site.save", {"template": "classic", "theme": {}, "content": full_content()})
    assert jumps_to_the_login(visit(client))


def test_a_site_taken_offline_jumps_to_the_login_again(client):
    publish()
    run("website.site.unpublish")
    assert jumps_to_the_login(visit(client))


def test_a_signed_in_person_gets_the_shell(client, make_user):
    publish()
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))
    response = visit(client)
    assert response.status_code == 200
    assert "Fresh food every day" not in response.content.decode()


def test_other_paths_still_jump_to_the_login(client):
    publish()
    response = client.get("/website", HTTP_HOST=A_HOST, HTTP_ACCEPT=HTML)
    assert jumps_to_the_login(response)


def test_a_site_published_by_one_hub_is_not_the_home_page_of_another(client, hub_b):
    publish()
    assert jumps_to_the_login(visit(client, host=B_HOST))
    with use_hub(hub_b):
        assert public_home.is_published(Hub.objects.get(slug=B.key)) is False


def test_each_hub_shows_its_own_site_on_its_root(client, hub_b):
    publish()
    with use_hub(hub_b):
        publish(template="bold", ctx=ctx_for(scope=B), hero={"title": "Bea's barber shop"})
    a_page, b_page = visit(client).content.decode(), visit(client, host=B_HOST).content.decode()
    assert "Fresh food every day" in a_page and "ws-classic" in a_page and "Bea" not in a_page
    assert "Bea&#x27;s barber shop" in b_page and "ws-bold" in b_page and "Fresh food every day" not in b_page


def test_with_the_module_off_in_the_hub_neither_the_root_nor_the_public_api_show_its_site(client, monkeypatch):
    # The same guard on every public path: the module on in this hub (``base.apps_on.active_apps``) and a live
    # publication of its own.
    publish()
    from apps.website import queries
    from base import public_catalog

    on = queries.public.active_apps
    monkeypatch.setattr(queries.public, "active_apps", lambda scope: on(scope) - {"website"})
    monkeypatch.setattr(public_catalog, "active_apps", lambda scope: on(scope) - {"website"})
    assert jumps_to_the_login(visit(client))
    assert public_home.is_published(Hub.objects.get(slug=A.key)) is False
    for path in ("/api/website/public/site", "/api/website/public/catalog"):
        response = client.get(path, HTTP_HOST=A_HOST)
        assert (response.status_code, response.json()["error"]["code"]) == (404, "app_inactive"), path


def test_a_site_switched_live_by_hand_without_a_publication_is_not_shown(client):
    # flow: WEBSITE-F10 — the Hub's admin may tick «live» on a site never published: nothing is published to show,
    # so `/` still jumps to the login and the public reads are not found (never a page of an empty publication).
    run("website.site.save", {"template": "classic", "theme": {}, "content": full_content()})
    Site.objects.filter().update(is_live=True)
    assert public_home.is_published(Hub.objects.get(slug=A.key)) is False
    assert jumps_to_the_login(visit(client))
    public = client.get("/api/website/public/site", HTTP_HOST=A_HOST)
    assert (public.status_code, public.json()["error"]["code"]) == (404, "website.not_published")


def test_is_published_says_whether_a_publication_is_live():
    hub = Hub.objects.get(slug=A.key)
    assert public_home.is_published(hub) is False
    publish()
    assert public_home.is_published(hub) is True
    run("website.site.unpublish")
    assert public_home.is_published(hub) is False



# The chat's button


def open_chat() -> None:
    """The business's Chat open, with its website button switched on."""
    run("chat.settings.update", {"open": True, "website_button": True})


def chat_buttons(page: str) -> list[str]:
    """Where the page's chat button opens the chat page: in its window's frame (the page as the window wears it), or
    by its link."""
    return chat_windows(page) + chat_links(page)


def chat_windows(page: str) -> list[str]:
    return re.findall(r'<iframe\b[^>]*\bdata-src="([^"]*)"', page)


def chat_links(page: str) -> list[str]:
    return re.findall(r'<a\b[^>]*href="([^"]*)"[^>]*\bdata-ep-chat(?![-\w])', page)


def chat_nav(page: str) -> list[str]:
    """Where «Chat» in the bar and in the footer leads."""
    return re.findall(r'<a\b[^>]*href="([^"]*)"[^>]*\bdata-ep-chat-link\b', page)


def test_an_open_chat_that_wants_it_puts_its_button_on_the_page(client):
    # flow: WEBSITE-F10 — at the bottom right, opening the chat page on the business's address in a window.
    open_chat()
    publish()
    assert chat_windows(visit(client).content.decode()) == ["/chat?embed=1"]
    assert chat_links(visit(client).content.decode()) == []
    assert chat_nav(visit(client).content.decode()) == ["/chat"] * 2
    assert 'aria-label="Escribir a Pepe&#x27;s Bistro"' in visit(client, language="es").content.decode()


def test_until_the_business_switches_it_on_the_page_has_no_button(client, monkeypatch):
    # The chat is open from the start; its website button is not, neither before its settings are saved nor after.
    publish()
    assert chat_buttons(visit(client).content.decode()) == []
    run("chat.settings.update", {"open": False})
    run("chat.settings.update", {"open": True})
    later(monkeypatch, 61)
    assert chat_buttons(visit(client).content.decode()) == []


def test_with_the_chat_closed_the_page_has_no_button_nor_link(client):
    run("chat.settings.update", {"open": False, "website_button": True})
    publish()
    assert chat_buttons(visit(client).content.decode()) == []
    assert chat_nav(visit(client).content.decode()) == []


def test_the_kept_page_follows_the_chat_s_switch_within_a_minute(client, monkeypatch):
    open_chat()
    publish()
    assert chat_buttons(visit(client).content.decode()) == ["/chat?embed=1"]
    run("chat.settings.update", {"website_button": False})
    later(monkeypatch, 61)
    assert chat_buttons(visit(client).content.decode()) == []
    run("chat.settings.update", {"website_button": True})
    later(monkeypatch, 122)
    assert chat_buttons(visit(client).content.decode()) == ["/chat?embed=1"]
    # One page kept for the publication, painted again each time.
    assert len(chat_buttons(cache.get(page_cache_key(A.key, 1, "en", local_day(""), "EUR"))["html"])) == 1


def test_with_the_chat_off_in_the_business_the_page_has_no_button(client, monkeypatch):
    from apps.website import app_pages

    open_chat()
    on = app_pages.active_apps
    monkeypatch.setattr(app_pages, "active_apps", lambda scope: on(scope) - {"chat"})
    publish()
    assert chat_buttons(visit(client).content.decode()) == []


# The link to the menus


def menus_links(page: str) -> list[str]:
    return re.findall(r'<a\b[^>]*href="([^"]*)"[^>]*\bdata-ep-menus\b', page)


def test_a_published_menu_puts_the_link_to_the_menus_page_in_the_bar_and_the_footer(client):
    # flow: WEBSITE-F10 — «Our menus», to the menus' page on the business's address (COMBO-F17).
    make_combo("Menu of the day")
    run("combo.combo.publish", {"combo": "Menu of the day"})
    publish()
    assert menus_links(visit(client).content.decode()) == [f"/p/{A.key}/menu"] * 2
    assert menus_links(visit(client, language="es").content.decode()) == [f"/p/{A.key}/menu"] * 2
    assert visit(client, language="es").content.decode().count(">Nuestros menús</a>") == 2


def test_without_a_published_menu_the_page_has_no_link(client):
    make_combo("Menu of the day")
    publish()
    assert menus_links(visit(client).content.decode()) == []


def test_the_kept_page_follows_the_menus_publishing_within_a_minute(client, monkeypatch):
    make_combo("Menu of the day", is_published=True)
    publish()
    assert menus_links(visit(client).content.decode()) == [f"/p/{A.key}/menu"] * 2
    run("combo.combo.unpublish", {"combo": "Menu of the day"})
    later(monkeypatch, 61)
    assert menus_links(visit(client).content.decode()) == []
    run("combo.combo.publish", {"combo": "Menu of the day"})
    later(monkeypatch, 122)
    assert menus_links(visit(client).content.decode()) == [f"/p/{A.key}/menu"] * 2



# The look the menus' page wears


def menus_page(client, language="en"):
    """The menus' page as a visitor's browser opens it: base's public door with the business's money and, while it
    publishes its website, the website's look."""
    response = client.get(f"/p/{A.key}/menu", HTTP_HOST=A_HOST, HTTP_ACCEPT=HTML, HTTP_ACCEPT_LANGUAGE=language)
    assert response.status_code == 200
    return json_block(response, "public-door")[1]


def test_the_menus_page_wears_the_published_site_s_look_in_the_visitor_s_language(client):
    # flow: COMBO-F17 — the template, palette, letters, name and links of the site, as the page paints them.
    make_combo("Menu of the day", is_published=True)
    publish(template="minimal")
    look = menus_page(client, language="es")["look"]
    assert (look["template"], look["letters"], look["name"]) == ("minimal", LETTERS["minimal"], "Pepe's Bistro")
    assert look["light"]["primary"] == resolve("forest", None)["light"]["primary"]
    assert look["bar_links"][0] == look["footer_links"][0] == {"href": f"/p/{A.key}/menu", "label": "Nuestros menús"}
    assert look["login"] == {"href": "/auth/login", "label": "Entrar"}


def test_the_menus_page_of_a_browser_asking_for_no_language_wears_the_look_in_spanish_as_the_site(client):
    make_combo("Menu of the day", is_published=True)
    publish()
    response = client.get(f"/p/{A.key}/menu", HTTP_HOST=A_HOST, HTTP_ACCEPT=HTML)
    assert json_block(response, "public-door")[1]["look"]["login"] == {"href": "/auth/login", "label": "Entrar"}
    assert menus_page(client, language="en")["look"]["login"]["label"] == "Log in"


def test_without_a_published_site_the_menus_page_wears_no_look(client):
    make_combo("Menu of the day", is_published=True)
    assert "look" not in menus_page(client)
    publish()
    run("website.site.unpublish")
    assert "look" not in menus_page(client)


def test_a_site_gone_offline_after_the_check_gives_no_look(rf):
    # Between «is it published?» and the look the owner may take it offline: the page then wears none.
    publish()
    request = rf.get(f"/p/{A.key}/menu", HTTP_HOST=A_HOST)
    request.hub, request.LANGUAGE_CODE = Hub.objects.get(slug=A.key), "en"
    assert public_home.look(request)["template"] == "classic"
    run("website.site.unpublish")
    assert public_home.look(request) is None


# «Book», to the booking page


def book_links(page: str) -> list[str]:
    """Where the page's «Book» goes: its link in the bar, then its button in the header."""
    hero = page[page.index('data-ep-section="hero"') :]
    return re.findall(r'<a\b[^>]*href="([^"]*)"[^>]*\bdata-ep-book\b', page) + re.findall(
        rf'<a\b[^>]*href="([^"]*/p/{A.key}/book)"', hero
    )


def test_a_booking_page_that_takes_bookings_puts_book_in_the_bar_and_the_header(client):
    # flow: WEBSITE-F10 — «Book», to the booking page on the business's address (ONLINE_BOOKING-F01).
    make_page()
    publish()
    assert book_links(visit(client).content.decode()) == [f"/p/{A.key}/book"] * 2
    assert visit(client, language="es").content.decode().count(">Reservar</a>") == 2


def test_with_the_booking_page_off_the_page_has_no_book(client):
    make_page(is_enabled=False)
    publish()
    assert book_links(visit(client).content.decode()) == []


def test_the_kept_page_follows_the_booking_page_within_a_minute(client, monkeypatch):
    settings = make_page()
    publish()
    assert book_links(visit(client).content.decode()) == [f"/p/{A.key}/book"] * 2
    settings.is_enabled = False
    settings.save()
    later(monkeypatch, 61)
    assert book_links(visit(client).content.decode()) == []
    settings.is_enabled = True
    settings.save()
    later(monkeypatch, 122)
    assert book_links(visit(client).content.decode()) == [f"/p/{A.key}/book"] * 2


# Google's reviews


@pytest.fixture
def google(monkeypatch, settings):
    """Google as ``reviews.load`` would ask it: ``answers`` is what each call gets (a payload kept, or ``None``)."""
    settings.GOOGLE_PLACES_API_KEY = "test-key"
    state = {"calls": [], "answer": google_reviews()}

    def load(slug, ref, address):
        state["calls"].append(ref)
        found = reviews.cached(slug, ref, address)
        if found is not None:
            return found if isinstance(found, dict) else None
        answer = state["answer"]
        cache.set(reviews.reviews_key(slug, PLACE_ID), answer or reviews.FAILED, reviews.TTL)
        return answer

    monkeypatch.setattr(reviews, "load", load)
    return state


def test_the_page_shows_googles_reviews_asked_once_and_kept_in_the_site(client, google):
    publish(reviews={"place_ref": PLACE_ID})
    page = visit(client).content.decode()
    assert 'data-ep-section="reviews"' in page and "128 reviews on Google" in page and "Cliente 0" in page
    assert google["calls"] == [PLACE_ID]
    assert Site.objects.get().reviews_snapshot["place_id"] == PLACE_ID
    # The page is kept: the next visitor costs Google nothing.
    visit(client)
    assert google["calls"] == [PLACE_ID]


def test_when_google_fails_the_page_shows_the_sites_last_good_reviews(client, google):
    publish(reviews={"place_ref": PLACE_ID})
    Site.objects.update(reviews_snapshot=google_reviews(count=9))
    google["answer"] = None
    page = visit(client).content.decode()
    assert "9 reviews on Google" in page
    assert Site.objects.get().reviews_snapshot["count"] == 9


def test_without_anything_from_google_the_page_has_no_reviews(client, google):
    publish(reviews={"place_ref": PLACE_ID})
    google["answer"] = None
    page = visit(client).content.decode()
    assert 'data-ep-section="reviews"' not in page and 'href="#reviews"' not in page


def test_hidden_reviews_never_ask_google(client, google):
    publish(reviews={"place_ref": PLACE_ID, "hidden": True})
    assert 'data-ep-section="reviews"' not in visit(client).content.decode()
    assert google["calls"] == []

