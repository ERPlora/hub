"""The door of a third party's signed notice (``POST /p/<slug>/notify/<operation>`` of the hub's own host): a form a
server outside sends, with no session, no cookie and no CSRF token, which an app takes by naming a permission of its own
in ``public_notifications``.

Whoever sends it holds that one permission and nothing else, in the business of the host. What authenticates it is the
signature the operation checks: here a probe of the demo app, declared for the test alone, notes who called and writes a
row, so that a notice let in by mistake is seen.
"""

import logging
import os
import subprocess
import sys
from pathlib import Path
from urllib.parse import urlencode

import pytest
from django.apps import apps
from django.conf import settings as django_settings
from django.core import checks
from django.core.cache import caches
from django.test import Client
from django.urls import resolve
from django.utils import translation
from live.database_cut import DatabaseCut
from live.errors import PermissionDenied
from live.operations import INTERNAL, Operation, registry
from ninja import Schema

from apps.demo.models import Item
from base import public_notices
from base.models import Hub
from base.models.profile import Profile
from base.public_notices import MAX_BODY, notify
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HOST, HUB_DB, A, B, in_business_a
from base.tests.test_public_door import B_HOST, turn_off

#: Fixtures of the business's tests: business A entered.
__all__ = ["in_business_a"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

OPERATION = "demo.notice.receive"
PERMISSION = "demo.notify"
FORM = "application/x-www-form-urlencoded"
REPO = Path(__file__).resolve().parents[2]
SETTINGS = django_settings.SETTINGS_MODULE


class NoticeIn(Schema):
    #: Every field has a default: a notice whose fields were lost on the way would run all the same.
    text: str = "lost"
    amount: int = 0


class NoticeOut(Schema):
    text: str
    amount: int


@pytest.fixture
def heard(monkeypatch):
    """The contexts of the notices that ran, each with the language active then: the demo app takes them, and each one
    writes an item in the business it ran in."""
    ran = []

    def receive(ctx, data):
        ran.append((ctx, translation.get_language()))
        Item.objects.create(name="Notice")
        if data.text == "forged":
            raise PermissionDenied("Not signed by this business's bank.", code="demo.bad_signature")
        return {"text": data.text, "amount": data.amount}

    demo = apps.get_app_config("demo")
    monkeypatch.setattr(demo, "permissions", {**demo.permissions, PERMISSION: "Notify"})
    monkeypatch.setattr(demo, "public_notifications", [PERMISSION], raising=False)
    probe = Operation(
        name=OPERATION,
        kind="command",
        permission=PERMISSION,
        input=NoticeIn,
        output=NoticeOut,
        expose_api=False,
        ai=INTERNAL,
        fn=receive,
    )
    monkeypatch.setitem(registry, OPERATION, probe)
    return ran


def send(data: dict | str, operation: str = OPERATION, *, slug: str = A.key, client=None, **extra):
    """The notice as a third party's server sends it: a form, and no cookie of anybody's."""
    sender = client or Client(enforce_csrf_checks=True)
    body = data if isinstance(data, str) else urlencode(data)
    extra = {"content_type": FORM, "HTTP_HOST": HOST, **extra}
    return sender.post(f"/p/{slug}/notify/{operation}", body, **extra)


def items(hub) -> int:
    with use_hub(hub):
        return Item.objects.count()


# A notice heard


def test_a_form_without_session_cookie_or_csrf_token_runs_the_operation_the_app_takes(heard, hub_a):
    response = send({"text": "paid", "amount": "1250"})
    assert (response.status_code, response.json()) == (200, {"text": "paid", "amount": 1250})
    assert "no-store" in response["Cache-Control"]
    assert not response.cookies
    assert items(hub_a) == 1


def test_the_sender_is_nobody_with_the_notice_s_permission_alone_in_the_host_s_business(heard):
    send({"text": "paid"})
    [(ctx, _language)] = heard
    assert (ctx.actor, ctx.permissions, ctx.scope) == (None, frozenset({PERMISSION}), A)
    # Nothing of the request but its form reaches the operation: no cookie, no session, no header.
    assert ctx.request is None


def test_a_person_signed_in_lends_the_notice_nothing(client, make_user, heard):
    user = make_user("boss", host=A.key, role="hub_owner")
    client.force_login(user)
    Profile.objects.create(username=user.username, language="es")
    response = send({"text": "paid"}, client=client)
    assert response.status_code == 200, response.content
    assert not response.cookies
    [(ctx, language)] = heard
    assert (ctx.actor, ctx.permissions, ctx.request) == (None, frozenset({PERMISSION}), None)
    assert (ctx.language, language) == ("en", "en")


def test_it_runs_in_the_business_s_language_whatever_the_sender_s_headers_say(heard, hub_a):
    # What it prints or writes is the business's: the sender is a machine.
    Hub.objects.filter(pk=hub_a.pk).update(language="es")
    sender = Client()
    sender.cookies[django_settings.LANGUAGE_COOKIE_NAME] = "en"
    assert send({"text": "paid"}, client=sender, HTTP_ACCEPT_LANGUAGE="en").status_code == 200
    [(ctx, language)] = heard
    assert (ctx.language, language) == ("es", "es")


def test_a_charset_the_sender_names_changes_nothing(heard):
    # Java's HTTP clients name Latin-1 by default; a form is UTF-8 whatever they say.
    response = send({"text": "señal"}, content_type=f"{FORM}; charset=ISO-8859-1")
    assert (response.status_code, response.json()["text"]) == (200, "señal")


def test_a_field_the_operation_does_not_know_is_left_out(heard):
    assert send({"text": "paid", "Ds_Date": "04/12/2026"}).json() == {"text": "paid", "amount": 0}


def test_the_operation_s_refusal_is_the_envelope_and_undoes_what_it_wrote(heard, hub_a):
    refused = send({"text": "forged"})
    assert (refused.status_code, refused.json()["error"]["code"]) == (403, "demo.bad_signature")
    assert (len(heard), items(hub_a)) == (1, 0)


# Two businesses


def test_each_business_hears_its_own_notices(heard, hub_a, hub_b):
    assert send({"text": "paid"}, slug=B.key, HTTP_HOST=B_HOST).status_code == 200
    [(ctx, _language)] = heard
    assert ctx.scope == B
    assert (items(hub_a), items(hub_b)) == (0, 1)


@pytest.mark.parametrize(("slug", "host"), [(B.key, HOST), (A.key, B_HOST)])
def test_the_business_is_the_host_s_never_the_address_s(heard, hub_a, hub_b, slug, host):
    assert send({"text": "paid"}, slug=slug, HTTP_HOST=host).status_code == 404
    assert (heard, items(hub_a), items(hub_b)) == ([], 0, 0)


# What is not found, and says nothing


def test_what_is_not_found_is_one_answer_whatever_the_reason(heard, hub_b, monkeypatch):
    def answer(*args, **kwargs):
        response = send(*args, **kwargs)
        # The headers by name: a date or a nonce is new each time.
        return response.status_code, response.content, sorted(response.headers)

    with use_hub(hub_b):
        turn_off(hub_b, "demo")
    answers = {
        "another business": answer({"text": "paid"}, slug=B.key),
        "no business": answer({"text": "paid"}, slug="nobody"),
        "app off": answer({"text": "paid"}, slug=B.key, HTTP_HOST=B_HOST),
        "another permission": answer({"name": "Free"}, "demo.item.create"),
        "a public page's": answer({}, "online_booking.public.page"),
        "the platform's": answer({}, "base.business.get"),
        "no operation": answer({}, "demo.notice.nothing"),
    }
    monkeypatch.setattr(apps.get_app_config("demo"), "public_notifications", [])
    answers["undeclared"] = answer({"text": "paid"})
    first = answers["another business"]
    assert first[0] == 404
    assert {reason: found for reason, found in answers.items() if found != first} == {}
    assert heard == []


def test_the_app_turned_off_hears_nothing(heard, hub_a):
    turn_off(hub_a, "demo")
    refused = send({"text": "paid"})
    # Not ``app_inactive``: that would say the app is there.
    assert (refused.status_code, refused.json()["error"]["code"]) == (404, "not_found")
    assert (heard, items(hub_a)) == ([], 0)


@pytest.mark.parametrize("operation", ["demo.item.create", "demo.item.stats", "base.business.get", "sale.sale.complete"])
def test_whoever_runs_the_business_opens_nothing_more(client, make_user, heard, hub_a, operation):
    client.force_login(make_user("boss", host=A.key, role="hub_owner"))
    refused = send({"name": "Free"}, operation, client=client)
    assert (refused.status_code, refused.json()["error"]["code"]) == (404, "not_found")
    assert items(hub_a) == 0


def test_an_app_takes_notices_only_with_a_permission_of_its_own(heard, hub_a, monkeypatch):
    # The door hands its permission to anybody: an app may not hand out another's.
    monkeypatch.setattr(apps.get_app_config("sale"), "public_notifications", [PERMISSION], raising=False)
    monkeypatch.setattr(apps.get_app_config("demo"), "public_notifications", [])
    assert send({"text": "paid"}).status_code == 404
    assert (heard, items(hub_a)) == ([], 0)


# What the door does not understand


@pytest.mark.parametrize(
    ("body", "content_type"),
    [
        ('{"text": "paid"}', "application/json"),
        ("text=paid", "text/plain"),
        ("text=paid", ""),
        ('--x\r\nContent-Disposition: form-data; name="text"\r\n\r\npaid\r\n--x--\r\n', "multipart/form-data; boundary=x"),
    ],
)
def test_what_is_no_form_is_refused_before_the_operation_runs(heard, body, content_type):
    refused = send(body, content_type=content_type)
    assert (refused.status_code, refused.json()["error"]["code"]) == (422, "invalid_payload")
    assert heard == []


def test_a_field_sent_twice_is_refused_never_one_of_the_two(heard):
    refused = send("text=first&text=second")
    assert (refused.status_code, set(refused.json()["error"]["fields"])) == (422, {"text"})
    assert heard == []


def test_a_field_that_does_not_fit_is_the_422_envelope_with_its_name(heard):
    refused = send({"amount": "a lot"})
    assert (refused.status_code, refused.json()["error"]["code"]) == (422, "invalid_payload")
    assert set(refused.json()["error"]["fields"]) == {"amount"}
    assert heard == []


@pytest.mark.parametrize("method", ["get", "head", "put", "delete", "options"])
def test_a_notice_is_posted(client, heard, method):
    response = getattr(client, method)(f"/p/{A.key}/notify/{OPERATION}?text=paid", HTTP_HOST=HOST)
    assert (response.status_code, response["Allow"]) == (405, "POST")
    assert heard == []


# Its size


def body_of(size: int) -> str:
    return "text=" + "x" * (size - len("text="))


def test_a_body_beyond_the_limit_is_refused_unread_whoever_it_is_for(heard):
    assert send(body_of(MAX_BODY)).status_code == 200
    heard.clear()
    refused = send(body_of(MAX_BODY + 1))
    assert (refused.status_code, refused.json()["error"]["code"]) == (413, "payload_too_large")
    assert heard == []
    # Told before anything is looked up: the same for an operation that is not there.
    elsewhere = send(body_of(MAX_BODY + 1), "demo.notice.nothing")
    assert (elsewhere.status_code, elsewhere.content) == (413, refused.content)


def test_the_refusal_of_a_body_says_the_limit_it_went_past(heard):
    assert f"{MAX_BODY // 1024} KB" in send(body_of(MAX_BODY + 1)).json()["error"]["message"]


# How many


def test_past_the_limit_a_sender_waits_and_the_rest_are_heard(heard, hub_a, monkeypatch):
    monkeypatch.setattr(public_notices, "LIMIT", 2)
    assert [send({"text": "paid"}).status_code for _ in range(3)] == [200, 200, 429]
    refused = send({"text": "paid"})
    assert (refused.status_code, refused.json()["error"]["code"]) == (429, "base.rate_limited")
    assert (len(heard), items(hub_a)) == (2, 2)
    # Neither another sender nor another business of this one pays for it.
    assert send({"text": "paid"}, REMOTE_ADDR="198.51.100.7").status_code == 200
    assert send({"text": "paid"}, slug=B.key, HTTP_HOST=B_HOST).status_code == 200


def test_a_notice_refused_counts_too(heard, monkeypatch):
    monkeypatch.setattr(public_notices, "LIMIT", 2)
    answers = [send({"text": "forged"}), send("{}", content_type="application/json"), send({"text": "paid"})]
    assert [answer.status_code for answer in answers] == [403, 422, 429]


def test_the_sender_counted_is_the_address_the_proxies_saw(heard, settings, monkeypatch):
    settings.TRUSTED_PROXY_HOPS = 1
    monkeypatch.setattr(public_notices, "LIMIT", 1)

    def through(chain: str) -> int:
        return send({"text": "paid"}, HTTP_X_FORWARDED_FOR=chain).status_code

    assert [through("198.51.100.1, 203.0.113.9"), through("198.51.100.2, 203.0.113.9")] == [200, 429]
    assert through("198.51.100.1, 203.0.113.10") == 200


def test_with_the_cache_away_the_notice_is_heard_and_the_outage_is_logged(heard, monkeypatch, caplog):
    # Nobody sends a payment's notice twice, and its signature holds on its own.
    def away(*args, **kwargs):
        raise ConnectionError("Valkey is not answering")

    monkeypatch.setattr(caches["default"], "add", away)
    with caplog.at_level(logging.ERROR, logger="base.public_notices"):
        assert send({"text": "paid"}).status_code == 200
    [record] = [record for record in caplog.records if record.name == "base.public_notices"]
    assert record.levelno == logging.ERROR and record.exc_info
    assert len(heard) == 1


# A cut of the database


def test_a_notice_the_database_cut_before_it_ran_is_tried_again(heard, hub_a, monkeypatch):
    probe, cuts = registry[OPERATION], [DatabaseCut(repeatable=True)]
    receive = probe.fn

    def cut_once(ctx, data):
        if cuts:
            raise cuts.pop()
        return receive(ctx, data)

    monkeypatch.setattr(probe, "fn", cut_once)
    assert send({"text": "paid"}).status_code == 200
    assert (len(heard), items(hub_a)) == (1, 1)


# Its route


@pytest.mark.parametrize("slug", [A.key, "media", "catalog"])
def test_every_business_s_notices_have_their_route(slug):
    # A business called as the files' prefixes («media», «catalog») hears its notices too.
    assert resolve(f"/p/{slug}/notify/{OPERATION}").func is notify


# What an app declares, said at start (base.E023)


def notice_errors() -> list:
    return [error for error in checks.run_checks(tags=["base"]) if error.id == "base.E023"]


def test_the_notices_of_every_app_are_sound(heard):
    assert notice_errors() == []


@pytest.mark.parametrize(
    ("declared", "why"),
    [
        (["online_booking.public"], "not a permission of demo's own"),
        (["demo.nothing"], "not a permission of demo's own"),
        ({"items": "demo.view"}, "is not a list"),
        ("demo.view", "is not a list"),
        ([None], "is not a list"),
    ],
)
def test_a_declaration_that_takes_nothing_is_said_at_start(monkeypatch, declared, why):
    # Such a notice is left out: nobody would see why its address is not found.
    monkeypatch.setattr(apps.get_app_config("demo"), "public_notifications", declared, raising=False)
    errors = [error for error in notice_errors() if error.obj.label == "demo"]
    assert len(errors) == 1
    assert why in errors[0].msg


def test_a_declaration_that_is_wrong_takes_none_of_its_notices(heard, hub_a, monkeypatch):
    monkeypatch.setattr(apps.get_app_config("demo"), "public_notifications", [PERMISSION, "sale.view_sales"])
    assert send({"text": "paid"}).status_code == 404
    assert (heard, items(hub_a)) == ([], 0)


CHECKED_AT_START = """
import django

django.setup()
from django.apps import apps
from django.core import checks

apps.get_app_config("demo").public_pages = ["items"]
apps.get_app_config("demo").public_notifications = "demo.view"
print(sorted({error.id for error in checks.run_checks(tags=["base"])}))
"""


def test_the_hub_checks_what_the_apps_open_to_anyone_before_any_address_is_asked_for():
    # `manage.py check` in a process that has loaded no route yet.
    started = subprocess.run(
        [sys.executable, "-c", CHECKED_AT_START],
        cwd=REPO,
        env={**os.environ, "DJANGO_SETTINGS_MODULE": SETTINGS},
        capture_output=True,
        text=True,
        timeout=120,
    )
    assert started.returncode == 0, started.stderr
    assert "base.E020" in started.stdout and "base.E023" in started.stdout
