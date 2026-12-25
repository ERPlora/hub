"""The hub's public door (``/p/<slug>/…`` of its own host): the pages an app gives the business's customers, without a
session — today Online booking's ``/p/<slug>/book`` and a customer's personal link, ``/p/<slug>/book/<token>``.

The page is the SPA's HTML, whose route of that path paints it, and its calls go through ``POST
/p/<slug>/api/<operation>``, run in this process as nobody signed in, holding only the page's permission. The business
is the host's, never the address: another business's slug on this host, or this one's on another host, is not found and
shows nothing of either.
"""

import hashlib
import hmac
import json

import pytest
from django.apps import apps
from django.conf import settings
from django.core import checks
from django.test import Client
from django.urls import resolve

from apps.appointment.models.appointments import Appointment
from apps.online_booking.models import Booking
from apps.online_booking.tests.conftest import (
    TUESDAY,
    anytime,
    booking_data,
    clock,
    make_page,
    no_rule_of_hours,
    open_salon,
)
from base import activation, public_home
from base.image_catalog import catalog_image
from base.media import media
from base.models import Hub
from base.models.activation import AppActivation
from base.public_door import call, open_page
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HOST, HUB_DB, A, B, in_business_a
from base.tests.test_spa import csp_directives, csp_nonce, json_block

#: Fixtures of Online booking's tests: business A entered, its clock stood still, and the hours of its diary open.
__all__ = ["anytime", "clock", "in_business_a"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]
B_HOST = f"{B.key}.localhost"
PAGE = f"/p/{A.key}/book"
#: A personal link's token as Online booking hands them out (``secrets.token_urlsafe(32)``), of no booking.
TOKEN = "Zx9-_" + "a" * 38


def link(token: str, slug: str = A.key) -> str:
    return f"/p/{slug}/book/{token}"


def door(client, operation: str, data: dict | None = None, *, host: str = HOST, slug: str = A.key, **headers):
    """A call of the page through the door, as its script makes it: the input as the JSON body."""
    return client.post(
        f"/p/{slug}/api/{operation}",
        json.dumps(data or {}),
        content_type="application/json",
        HTTP_HOST=host,
        **headers,
    )


def turn_off(hub, label: str = "online_booking") -> None:
    with use_hub(hub):
        assert AppActivation.objects.filter(host=hub.slug, app=label).update(state="off", chosen=False) == 1
    activation.forget(hub.slug)


# The page


def test_the_booking_page_is_the_shell_for_a_visitor_without_a_session(client):
    response = client.get(PAGE, HTTP_HOST=HOST, HTTP_ACCEPT="text/html")
    assert response.status_code == 200
    _, me = json_block(response, "session-me")
    assert (me["user"], me["permissions"]) == (None, [])
    # A visitor has no session to read the business's money or clock with: the page gets them here, for its prices and
    # its hours.
    _, door_block = json_block(response, "public-door")
    assert door_block == {"slug": A.key, "currency": "EUR", "currency_decimals": 2, "timezone": "Europe/Madrid"}
    assert "no-store" in response["Cache-Control"]


def test_the_page_names_the_business_s_own_clock_or_the_deployment_s_when_it_has_none_python_knows(client):
    Hub.objects.filter(slug=A.key).update(timezone="Atlantic/Canary")
    _, door_block = json_block(client.get(PAGE, HTTP_HOST=HOST, HTTP_ACCEPT="text/html"), "public-door")
    assert door_block["timezone"] == "Atlantic/Canary"
    Hub.objects.filter(slug=A.key).update(timezone="Mars/Olympus")
    _, door_block = json_block(client.get(PAGE, HTTP_HOST=HOST, HTTP_ACCEPT="text/html"), "public-door")
    assert door_block["timezone"] == settings.TIME_ZONE


@pytest.mark.parametrize(
    ("headers", "language"),
    [({}, "es"), ({"HTTP_ACCEPT_LANGUAGE": "de"}, "es"), ({"HTTP_ACCEPT_LANGUAGE": "en-GB"}, "en")],
)
def test_the_page_speaks_the_visitor_s_browser_language_else_spanish(client, headers, language):
    response = client.get(PAGE, HTTP_HOST=HOST, HTTP_ACCEPT="text/html", **headers)
    assert f'<html lang="{language}"' in response.content.decode()
    assert json_block(response, "spa-config")[1]["lang"] == language


def test_the_page_of_a_signed_in_person_keeps_the_language_of_their_session(client, make_user):
    # Their session's language, here the Hub's own, not the visitor's Spanish.
    client.force_login(make_user())
    response = client.get(PAGE, HTTP_HOST=HOST, HTTP_ACCEPT="text/html")
    assert json_block(response, "spa-config")[1]["lang"] == "en"


def test_the_page_wears_the_look_of_the_business_s_published_website(client, monkeypatch):
    # The website's template, palette and letters reach the page with its HTML: it paints in them from the start.
    look = {"template": "classic", "mode": "light"}
    monkeypatch.setattr(public_home, "look", lambda request: look if request.hub.slug == A.key else None)
    _, door_block = json_block(client.get(PAGE, HTTP_HOST=HOST, HTTP_ACCEPT="text/html"), "public-door")
    assert door_block == {"slug": A.key, "currency": "EUR", "currency_decimals": 2, "timezone": "Europe/Madrid", "look": look}
    monkeypatch.setattr(public_home, "look", lambda request: None)
    _, door_block = json_block(client.get(PAGE, HTTP_HOST=HOST, HTTP_ACCEPT="text/html"), "public-door")
    assert door_block == {"slug": A.key, "currency": "EUR", "currency_decimals": 2, "timezone": "Europe/Madrid"}


def policy(response) -> dict[str, str]:
    """``response``'s Content Security Policy by directive, its nonce masked."""
    nonce = csp_nonce(response)
    return {name: value.replace(nonce, "<nonce>") for name, value in csp_directives(response).items()}


def test_its_content_security_policy_is_the_shell_s_strict_one(client):
    page = client.get(PAGE, HTTP_HOST=HOST)
    shell = client.get("/demo/items", HTTP_HOST=HOST)
    assert policy(page) == policy(shell)
    assert "'unsafe-inline'" not in policy(page)["script-src"]


def test_a_page_is_framed_by_nobody_unless_its_app_lets_its_own_host_frame_it(client, monkeypatch):
    shut = client.get(PAGE, HTTP_HOST=HOST)
    assert (policy(shut)["frame-ancestors"], shut["X-Frame-Options"]) == ("'none'", "DENY")
    # The website's window frames the chat page on the business's own host: the app names the page in `public_framed`.
    monkeypatch.setattr(apps.get_app_config("online_booking"), "public_framed", {"book"}, raising=False)
    for path in (PAGE, link(TOKEN)):
        framed = client.get(path, HTTP_HOST=HOST)
        assert policy(framed) == {**policy(shut), "frame-ancestors": "'self'"}
        assert framed["X-Frame-Options"] == "SAMEORIGIN"


@pytest.mark.parametrize(
    ("path", "host"),
    [
        (f"/p/{B.key}/book", HOST),
        (PAGE, B_HOST),
        (f"/p/{A.key}/nothing", HOST),
        (f"/p/{A.key}/media", HOST),
        (link(TOKEN, B.key), HOST),
        (link(TOKEN), B_HOST),
        (f"/p/{A.key}/nothing/{TOKEN}", HOST),
        (f"{link(TOKEN)}/more", HOST),
        (link("not.a.token"), HOST),
    ],
)
def test_another_business_s_page_or_one_no_app_gives_is_not_found(client, path, host):
    response = client.get(path, HTTP_HOST=host, HTTP_ACCEPT="text/html")
    assert response.status_code == 404
    assert b"session-me" not in response.content


def test_a_business_that_turned_online_booking_off_has_no_page(client, hub_a):
    turn_off(hub_a)
    assert client.get(PAGE, HTTP_HOST=HOST).status_code == 404
    assert client.get(link(TOKEN), HTTP_HOST=HOST).status_code == 404
    refused = door(client, "online_booking.public.page")
    assert (refused.status_code, refused.json()["error"]["code"]) == (404, "not_found")


@pytest.mark.parametrize("path", [PAGE, link(TOKEN)])
def test_the_page_is_read_never_posted(client, path):
    assert client.post(path, HTTP_HOST=HOST).status_code == 405


def test_an_app_opens_a_page_only_with_a_permission_of_its_own(client, monkeypatch):
    # The door hands its permission to anybody: an app may not hand out another's.
    monkeypatch.setattr(apps.get_app_config("demo"), "public_pages", {"steal": "online_booking.public"}, raising=False)
    assert client.get(f"/p/{A.key}/steal", HTTP_HOST=HOST).status_code == 404


# The calls


def test_a_visitor_reads_the_page_its_services_and_free_times_and_books(client, anytime):
    salon = open_salon()
    page = door(client, "online_booking.public.page")
    # Its browser asks for no language: Spanish.
    assert (page.status_code, page.json()["title"]) == (200, "Reserva tu cita")
    assert "no-store" in page["Cache-Control"]
    services = door(client, "online_booking.public.services", {"limit": 100})
    assert [row["name"] for row in services.json()["rows"]] == ["Colour", "Haircut"]
    slots = door(
        client, "online_booking.public.slots", {"service_ids": [str(salon.cut.id)], "date": TUESDAY.isoformat()}
    )
    assert slots.status_code == 200 and slots.json()["slots"]
    booked = door(client, "online_booking.public.book", booking_data(salon, "10:00"))
    assert booked.status_code == 200, booked.content
    appointment = Appointment.objects.get(number=booked.json()["number"])
    assert (appointment.source, appointment.created_by) == ("online", "online booking")
    assert len(booked.json()["token"]) >= 43


def test_the_visitor_is_the_request_s_last_forwarded_address(client, anytime, settings):
    salon = open_salon()
    booked = door(
        client,
        "online_booking.public.book",
        booking_data(salon, "10:00"),
        HTTP_X_FORWARDED_FOR="198.51.100.1, 203.0.113.9",
    )
    assert booked.status_code == 200, booked.content
    fingerprint = hmac.new(settings.SECRET_KEY.encode(), b"203.0.113.9", hashlib.sha256).hexdigest()
    assert Booking.objects.get(appointment__number=booked.json()["number"]).requester == fingerprint


def test_a_signed_in_person_books_as_the_visitor_never_as_themselves(client, make_user, anytime):
    client.force_login(make_user("boss", host=A.key, role="hub_owner"))
    salon = open_salon()
    booked = door(client, "online_booking.public.book", booking_data(salon, "10:00"))
    assert booked.status_code == 200, booked.content
    assert Appointment.objects.get(number=booked.json()["number"]).created_by == "online booking"


@pytest.mark.parametrize(
    "operation",
    ["online_booking.settings.get", "online_booking.booking.list", "base.business.get", "online_booking.nothing"],
)
def test_the_door_runs_only_the_page_s_public_operations(client, make_user, operation):
    # Not even for whoever runs the business: the door holds the page's permission and nothing else.
    client.force_login(make_user("boss", host=A.key, role="hub_owner"))
    make_page()
    refused = door(client, operation)
    assert (refused.status_code, refused.json()["error"]["code"]) == (404, "not_found")


def test_another_business_s_slug_or_host_reads_nothing_of_it(client, hub_b):
    make_page(page_title="Salon A")
    with use_hub(hub_b):
        make_page(page_title="Salon B")
    assert door(client, "online_booking.public.page").json()["title"] == "Salon A"
    for host, slug in ((HOST, B.key), (B_HOST, A.key)):
        refused = door(client, "online_booking.public.page", host=host, slug=slug)
        assert (refused.status_code, refused.json()["error"]["code"]) == (404, "not_found")
        assert "Salon" not in refused.content.decode()
    assert door(client, "online_booking.public.page", host=B_HOST, slug=B.key).json()["title"] == "Salon B"


def test_a_refusal_is_the_envelope_in_the_visitor_s_language(client):
    # No settings saved yet: the page is off.
    refused = door(client, "online_booking.public.page", HTTP_ACCEPT_LANGUAGE="es")
    assert refused.status_code == 404
    assert refused.json()["error"] == {
        "code": "online_booking.page_disabled",
        "message": "Este negocio no acepta reservas online ahora mismo.",
    }
    # As its page: a browser asking for no language the Hub speaks reads Spanish, one asking for English, English.
    assert door(client, "online_booking.public.page").json()["error"] == refused.json()["error"]
    english = door(client, "online_booking.public.page", HTTP_ACCEPT_LANGUAGE="en").json()["error"]["message"]
    assert english == "This business does not take online bookings right now."


def test_a_field_refused_is_the_422_envelope_with_its_field(client, anytime):
    salon = open_salon()
    refused = door(client, "online_booking.public.book", booking_data(salon, phone="12"))
    assert (refused.status_code, set(refused.json()["error"]["fields"])) == (422, {"phone"})
    missing = door(client, "online_booking.public.book", {})
    assert missing.status_code == 422
    assert {"service_ids", "start", "name", "phone"} <= set(missing.json()["error"]["fields"])
    broken = client.post(
        f"/p/{A.key}/api/online_booking.public.page", "{", content_type="application/json", HTTP_HOST=HOST
    )
    assert (broken.status_code, broken.json()["error"]["code"]) == (422, "invalid_payload")


def test_a_call_is_posted_with_the_page_s_csrf_token(hub_a):
    make_page()
    assert Client().get(f"/p/{A.key}/api/online_booking.public.page", HTTP_HOST=HOST).status_code == 405
    forged = Client(enforce_csrf_checks=True).post(
        f"/p/{A.key}/api/online_booking.public.page", "{}", content_type="application/json", HTTP_HOST=HOST
    )
    assert forged.status_code == 403


# A customer's personal link: the page, with a key its route reads and the door never does


def book_here(client, salon, *, host: str = HOST, slug: str = A.key) -> dict:
    """A booking made on the page as a customer makes it: its answer, with her link's token."""
    booked = door(client, "online_booking.public.book", booking_data(salon, "10:00"), host=host, slug=slug)
    assert booked.status_code == 200, booked.content
    return booked.json()


def test_her_link_opens_the_booking_page_whose_calls_read_her_booking(anytime):
    browser = Client(enforce_csrf_checks=True)
    booked = book_here(Client(), open_salon())
    response = browser.get(link(booked["token"]), HTTP_HOST=HOST, HTTP_ACCEPT="text/html")
    assert response.status_code == 200
    _, me = json_block(response, "session-me")
    assert (me["user"], me["permissions"]) == (None, [])
    _, door_block = json_block(response, "public-door")
    assert door_block == {"slug": A.key, "currency": "EUR", "currency_decimals": 2, "timezone": "Europe/Madrid"}
    assert "no-store" in response["Cache-Control"]
    # Her address never leaves the business's host as the referrer of a link she follows.
    assert response["Referrer-Policy"] == "same-origin"
    # The token goes in the body of the page's call, with the CSRF cookie the link's HTML set.
    seen = door(
        browser,
        "online_booking.public.booking",
        {"token": booked["token"]},
        HTTP_X_CSRFTOKEN=browser.cookies["csrftoken"].value,
    )
    assert (seen.status_code, seen.json()["number"]) == (200, booked["number"])


def test_the_page_of_a_link_never_says_whether_its_booking_exists(client, anytime):
    booked = book_here(client, open_salon())
    real = client.get(link(booked["token"]), HTTP_HOST=HOST)
    unknown = client.get(link(TOKEN), HTTP_HOST=HOST)
    assert real.status_code == unknown.status_code == 200
    assert booked["number"] not in real.content.decode()


def test_her_link_still_opens_with_the_page_switched_off(client, anytime):
    booked = book_here(client, open_salon())
    make_page(is_enabled=False)
    assert client.get(link(booked["token"]), HTTP_HOST=HOST).status_code == 200
    seen = door(client, "online_booking.public.booking", {"token": booked["token"]})
    assert (seen.status_code, seen.json()["number"]) == (200, booked["number"])


def test_another_business_s_link_shows_no_more_than_an_unknown_one(client, anytime, hub_b):
    with use_hub(hub_b):
        no_rule_of_hours()
        theirs = open_salon()
    booked = book_here(client, theirs, host=B_HOST, slug=B.key)
    unknown = door(client, "online_booking.public.booking", {"token": TOKEN})
    assert (unknown.status_code, unknown.json()["error"]["code"]) == (404, "online_booking.booking_not_found")
    here = door(client, "online_booking.public.booking", {"token": booked["token"]})
    assert (here.status_code, here.json()) == (unknown.status_code, unknown.json())
    elsewhere = door(client, "online_booking.public.booking", {"token": booked["token"]}, slug=B.key)
    assert (elsewhere.status_code, elsewhere.json()["error"]["code"]) == (404, "not_found")
    for refused in (here, elsewhere):
        assert booked["number"] not in refused.content.decode()
    own = door(client, "online_booking.public.booking", {"token": booked["token"]}, host=B_HOST, slug=B.key)
    assert own.json()["number"] == booked["number"]


@pytest.mark.parametrize(
    ("path", "view"),
    [
        # A business called «media» or «catalog» opens her link too.
        (link(TOKEN, "media"), open_page),
        (link(TOKEN, "catalog"), open_page),
        (f"/p/media/{'0' * 32}/online_booking/logo/one.webp", media),
        ("/p/catalog/bakery/bread.webp", catalog_image),
        (f"/p/{A.key}/api/online_booking.public.booking", call),
    ],
)
def test_a_link_takes_no_address_of_the_files_or_of_the_calls(path, view):
    assert resolve(path).func is view


# What an app declares, said at start (base.E020)


def page_errors() -> list:
    return [error for error in checks.run_checks(tags=["base"]) if error.id == "base.E020"]


def test_the_pages_of_every_app_are_sound():
    assert page_errors() == []


@pytest.mark.parametrize(
    ("declared", "why"),
    [
        ({"steal": "online_booking.public"}, "not a permission of demo's own"),
        ({"items": "demo.nothing"}, "not a permission of demo's own"),
        ({"book": "demo.view"}, "online_booking gives it too"),
        (["items"], "is not a dict"),
        ({"items": None}, "is not a dict"),
    ],
)
def test_a_page_that_opens_nothing_is_said_at_start(monkeypatch, declared, why):
    # Such a page is left out, or hides another's: nobody would see why its address is not found.
    monkeypatch.setattr(apps.get_app_config("demo"), "public_pages", declared, raising=False)
    errors = [error for error in page_errors() if error.obj.label == "demo"]
    assert len(errors) == 1
    assert why in errors[0].msg


def test_a_page_two_apps_give_is_nobody_s(client, monkeypatch):
    # Which app's it is would hang on the order they are installed in: neither opens it.
    monkeypatch.setattr(apps.get_app_config("demo"), "public_pages", {"book": "demo.view"}, raising=False)
    assert client.get(PAGE, HTTP_HOST=HOST).status_code == 404


# The body of a call


def padded(megabytes: int) -> str:
    """A page's call whose JSON body weighs ``megabytes`` MB."""
    return json.dumps({"pad": "x" * (megabytes * 1024 * 1024)})


def test_a_call_heavier_than_djangos_ceiling_is_refused(client):
    open_salon()
    response = client.post(
        f"/p/{A.key}/api/online_booking.public.page", padded(3), content_type="application/json", HTTP_HOST=HOST
    )
    assert response.status_code == 400


def test_an_app_whose_page_takes_files_lets_its_calls_weigh_what_it_declares(client, monkeypatch):
    open_salon()
    monkeypatch.setattr(apps.get_app_config("online_booking"), "public_body_bytes", 4 * 1024 * 1024, raising=False)
    path = f"/p/{A.key}/api/online_booking.public.page"
    taken = client.post(path, padded(3), content_type="application/json", HTTP_HOST=HOST)
    # Read whole and judged by its fields: the page's input takes no «pad».
    assert (taken.status_code, taken.json()["error"]["code"]) == (422, "invalid_payload")
    refused = client.post(path, padded(5), content_type="application/json", HTTP_HOST=HOST)
    assert (refused.status_code, refused.json()["error"]["code"]) == (413, "payload_too_large")
