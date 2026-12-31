"""Connecting, reconnecting and disconnecting the business's number from the inbox's Settings (WHATSAPP_INBOX-F01,
F02), through erplora.com's doors 10–12 (WORKBOOK «Contrato con el SaaS»).

``respx`` stands in for the transport to erplora.com only. What is checked: the business each door is asked for, what
the screen may open Meta's window with (and why not), how each refusal reads, that erplora.com's answer is the
business's number at once (its own row, never another business's), and that nothing waits for erplora.com inside a
transaction.
"""

import httpx
import psycopg
import pytest
import respx
from django.db import connection
from live.errors import OperationError, PermissionDenied
from live.models import OutboxEvent
from live.operations import get

from apps.whatsapp_inbox.models.channel import Channel
from apps.whatsapp_inbox.tests.conftest import HUB_DB, HUB_DB_COMMITTED, connect, ctx_for, run, system
from base.models import Hub
from base.tenancy.tests.business import A

pytestmark = HUB_DB

SAAS = "http://saas.test"
CONFIG = f"{SAAS}/internal/whatsapp/config"
CONNECT = f"{SAAS}/internal/whatsapp/connect"
DISCONNECT = f"{SAAS}/internal/whatsapp/disconnect"
RETURN_PAGE = "https://erplora.com/whatsapp/return"
CONFIGURED = {
    "configured": True,
    "app_id": "1234567890",
    "config_id": "9876543210",
    "graph_version": "v25.0",
    "redirect_uri": RETURN_PAGE,
}
WINDOW = {"code": "AQD-one-time"}
CONNECTED = {"connected": True, "phone_number": "+34910000000", "display_name": "Peluquería Ana", "history_requested": False}


@pytest.fixture(autouse=True)
def popups_kept(settings):
    """A Hub whose pages keep the window they open (the COOP base sets; Django's default cuts it)."""
    settings.SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin-allow-popups"


def events(name: str) -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=name)]


def refusal(name: str, payload: dict | None = None, ctx=None) -> OperationError:
    with pytest.raises(OperationError) as raised:
        run(name, payload, ctx)
    return raised.value


def envelope(status: int, code: str, message: str = "") -> httpx.Response:
    return httpx.Response(status, json={"error": {"code": code, "message": message}})


# ── WHATSAPP_INBOX-F01 What opens Meta's window (door 10) ───────────────────────────────────────


@respx.mock
def test_meta_s_window_opens_with_erplora_s_public_ids_for_this_business():
    route = respx.post(CONFIG).mock(return_value=httpx.Response(200, json=CONFIGURED))
    out = run("whatsapp_inbox.channel.prepare")
    assert out.model_dump() == {"available": True, "reason": None, **{k: v for k, v in CONFIGURED.items() if k != "configured"}}
    assert route.calls.last.request.content == b'{"hub":"tenant-a"}'


@respx.mock
def test_without_meta_s_app_on_erplora_there_is_nothing_to_open():
    respx.post(CONFIG).mock(
        return_value=httpx.Response(200, json={"configured": False, "app_id": "", "config_id": "", "graph_version": "v25.0"})
    )
    out = run("whatsapp_inbox.channel.prepare")
    assert (out.available, out.reason, out.app_id, out.config_id) == (False, "not_configured", "", "")


@pytest.mark.parametrize(
    "redirect",
    [
        None,  # erplora.com without its return page yet (its door 10 does not name one)
        "",
        "https://evil.example/whatsapp/return",  # never a page outside erplora.com
        "http://erplora.com/whatsapp/return",  # never over plain http
        "erplora.com/whatsapp/return",
    ],
)
@respx.mock
def test_the_code_only_comes_back_through_erplora_s_own_return_page(redirect):
    answer = {**CONFIGURED, "redirect_uri": redirect} if redirect is not None else {k: v for k, v in CONFIGURED.items() if k != "redirect_uri"}
    respx.post(CONFIG).mock(return_value=httpx.Response(200, json=answer))
    out = run("whatsapp_inbox.channel.prepare")
    assert (out.available, out.reason, out.redirect_uri) == (False, "window_unavailable", "")


LOCAL_SAAS = "http://localhost:8241"
LOCAL_RETURN_PAGE = f"{LOCAL_SAAS}/whatsapp/return"


@respx.mock
def test_in_development_erplora_s_own_http_return_page_opens_the_window(settings):
    # Development and the e2e run erplora.com over plain http (its own rule allows it only with DEBUG).
    settings.DEBUG, settings.SAAS_URL = True, LOCAL_SAAS
    respx.post(CONFIG).mock(return_value=httpx.Response(200, json={**CONFIGURED, "redirect_uri": LOCAL_RETURN_PAGE}))
    out = run("whatsapp_inbox.channel.prepare")
    assert (out.available, out.reason, out.redirect_uri) == (True, None, LOCAL_RETURN_PAGE)


@pytest.mark.parametrize(
    "redirect",
    [
        "http://localhost:8242/whatsapp/return",  # another port
        "http://127.0.0.1:8241/whatsapp/return",  # another host
        "https://localhost:8241/whatsapp/return",  # another scheme than SAAS_URL's
        f"{LOCAL_RETURN_PAGE}#done",  # a fragment
    ],
)
@respx.mock
def test_in_development_only_erplora_s_exact_origin_brings_the_code_back(settings, redirect):
    settings.DEBUG, settings.SAAS_URL = True, LOCAL_SAAS
    respx.post(CONFIG).mock(return_value=httpx.Response(200, json={**CONFIGURED, "redirect_uri": redirect}))
    out = run("whatsapp_inbox.channel.prepare")
    assert (out.available, out.reason, out.redirect_uri) == (False, "window_unavailable", "")


@pytest.mark.parametrize(
    "redirect",
    [
        "http://[x/whatsapp/return",  # an unclosed bracket: urlsplit cannot read it
        "http://[::1/whatsapp/return",
        "http://localhost:abc/whatsapp/return",  # a port that is not a number
    ],
)
@respx.mock
def test_a_return_page_that_cannot_be_read_opens_nothing_and_never_fails(settings, redirect):
    settings.DEBUG, settings.SAAS_URL = True, LOCAL_SAAS
    respx.post(CONFIG).mock(return_value=httpx.Response(200, json={**CONFIGURED, "redirect_uri": redirect}))
    out = run("whatsapp_inbox.channel.prepare")
    assert (out.available, out.reason, out.redirect_uri) == (False, "window_unavailable", "")


@pytest.mark.parametrize(
    ("debug", "saas_url", "redirect"),
    [
        (True, "https://erplora.com", "http://erplora.com/whatsapp/return"),  # erplora.com over https: never http
        (False, LOCAL_SAAS, LOCAL_RETURN_PAGE),  # outside development, not even an http SAAS_URL's own page
    ],
)
@respx.mock
def test_production_never_takes_a_return_page_over_plain_http(settings, debug, saas_url, redirect):
    settings.DEBUG, settings.SAAS_URL = debug, saas_url
    respx.post(CONFIG).mock(return_value=httpx.Response(200, json={**CONFIGURED, "redirect_uri": redirect}))
    out = run("whatsapp_inbox.channel.prepare")
    assert (out.available, out.reason, out.redirect_uri) == (False, "window_unavailable", "")


@respx.mock
def test_a_hub_that_cuts_the_windows_it_opens_does_not_offer_meta_s(settings):
    # Django's default COOP (same-origin) leaves Meta's window without its opener: its answer would never arrive.
    settings.SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"
    respx.post(CONFIG).mock(return_value=httpx.Response(200, json=CONFIGURED))
    out = run("whatsapp_inbox.channel.prepare")
    assert (out.available, out.reason) == (False, "popups_blocked")


@pytest.mark.parametrize(
    "field_value",
    [("app_id", "abc"), ("config_id", ""), ("graph_version", "25"), ("configured", "yes")],
)
@respx.mock
def test_an_answer_the_hub_does_not_understand_opens_nothing(field_value):
    field, value = field_value
    respx.post(CONFIG).mock(return_value=httpx.Response(200, json={**CONFIGURED, field: value}))
    error = refusal("whatsapp_inbox.channel.prepare")
    assert (error.status, error.code) == (503, "whatsapp_inbox.saas_unreachable")


@respx.mock
def test_erplora_out_of_reach_is_said_with_the_old_hub_s_words():
    respx.post(CONFIG).mock(side_effect=httpx.ConnectError("refused"))
    error = refusal("whatsapp_inbox.channel.prepare")
    assert (error.status, error.code) == (503, "whatsapp_inbox.saas_unreachable")
    assert error.message == "Your hub could not reach erplora.com. Check the connection and try again."


@respx.mock
def test_a_business_erplora_does_not_know_is_told_so_and_never_that_it_is_a_demo():
    respx.post(CONFIG).mock(return_value=envelope(404, "hub_unknown", "No such business."))
    error = refusal("whatsapp_inbox.channel.prepare")
    assert (error.status, error.code) == (409, "whatsapp_inbox.hub_unknown")
    assert error.message == "ERPlora does not recognise this business: contact ERPlora's support"


@pytest.mark.parametrize(
    ("operation", "payload"),
    [
        ("whatsapp_inbox.channel.prepare", None),
        ("whatsapp_inbox.channel.connect", WINDOW),
        ("whatsapp_inbox.channel.disconnect", None),
    ],
)
@respx.mock
def test_a_demo_connects_no_number_and_erplora_is_never_asked(operation, payload):
    # A demo connected a number it could never send from.
    Hub.objects.filter(slug=A.key).update(is_demo=True)
    error = refusal(operation, payload)
    assert (error.status, error.code, error.message) == (
        409, "whatsapp_inbox.demo", "A demo connects no WhatsApp number."
    )
    assert not respx.calls and not Channel.objects.exists()


def test_a_server_without_erplora_s_address_says_so(settings):
    settings.SAAS_INTERNAL_URL = ""
    error = refusal("whatsapp_inbox.channel.prepare")
    assert (error.status, error.code) == (409, "whatsapp_inbox.saas_unconfigured")


# ── WHATSAPP_INBOX-F01 Connecting the number Meta's window chose (door 11) ──────────────────────


@respx.mock
@HUB_DB
def test_the_number_meta_s_window_chose_is_the_business_s_at_once(hub_a, hub_b):
    from base.tenancy.context import use_hub
    from live.context import Scope

    route = respx.post(CONNECT).mock(return_value=httpx.Response(200, json=CONNECTED))
    with use_hub(hub_b):
        system("whatsapp_inbox.channel.sync", {"version": 9, "status": "not_connected"}, Scope("host", hub_b.slug))

    with use_hub(hub_a):
        out = run("whatsapp_inbox.channel.connect", WINDOW, ctx_for(scope=Scope("host", hub_a.slug)))
        assert out.model_dump() == CONNECTED
        # Only the window's one-time code: erplora.com asks Meta which account and number were chosen.
        assert route.calls.last.request.content == b'{"hub":"tenant-a","code":"AQD-one-time"}'
        a = run("whatsapp_inbox.channel.get", {}, ctx_for(scope=Scope("host", hub_a.slug)))
        assert (a.status, a.phone_number, a.display_name) == ("connected", "+34910000000", "Peluquería Ana")
        assert events("whatsapp_inbox.channel.connected") == [{"history_requested": False}]
    with use_hub(hub_b):
        b = run("whatsapp_inbox.channel.get", {}, ctx_for(scope=Scope("host", hub_b.slug)))
        assert (b.status, b.phone_number, b.synced_at is not None) == ("not_connected", "", True)


@respx.mock
def test_erplora_s_next_photo_still_wins_over_its_answer():
    respx.post(CONNECT).mock(return_value=httpx.Response(200, json=CONNECTED))
    connect(version=5, status="not_connected", phone_number="", display_name="")
    run("whatsapp_inbox.channel.connect", WINDOW)
    assert Channel.objects.get().version == 5  # the answer is no photo: its version stays
    assert connect(version=6, status="reconnect_needed").applied is True
    assert run("whatsapp_inbox.channel.get").status == "reconnect_needed"


@pytest.mark.parametrize(
    ("answer", "status", "code", "message"),
    [
        (
            envelope(409, "whatsapp.meta_rejected", "This authorization code has expired."),
            409,
            "whatsapp_inbox.meta_rejected",
            "Meta did not accept the connection: nothing was connected. Try again.",
        ),
        (
            envelope(409, "whatsapp.number_not_in_account"),
            409,
            "whatsapp_inbox.number_not_in_account",
            "Meta did not share any WhatsApp number with ERPlora: nothing was connected. Try again.",
        ),
        (
            envelope(429, "whatsapp.meta_rate_limited"),
            409,
            "whatsapp_inbox.meta_rate_limited",
            "Meta asks to wait before trying again. Try again in a few minutes.",
        ),
        (
            envelope(503, "whatsapp.meta_unreachable"),
            503,
            "whatsapp_inbox.meta_unreachable",
            "Meta did not answer: nothing was connected. Try again.",
        ),
        (
            envelope(502, "whatsapp.meta_no_token"),
            503,
            "whatsapp_inbox.meta_unreachable",
            "Meta did not answer: nothing was connected. Try again.",
        ),
        (
            envelope(503, "whatsapp.not_configured"),
            409,
            "whatsapp_inbox.whatsapp_unavailable",
            "WhatsApp is not available in ERPlora yet.",
        ),
        (
            envelope(404, "hub_unknown"),
            409,
            "whatsapp_inbox.hub_unknown",
            "ERPlora does not recognise this business: contact ERPlora's support",
        ),
        (
            envelope(401, "unauthorized"),
            503,
            "whatsapp_inbox.saas_refused",
            "erplora.com did not take the request. Try again later.",
        ),
    ],
)
@respx.mock
def test_each_refusal_says_why_and_connects_nothing(answer, status, code, message):
    respx.post(CONNECT).mock(return_value=answer)
    error = refusal("whatsapp_inbox.channel.connect", WINDOW)
    assert (error.status, error.code, error.message) == (status, code, message)
    assert not Channel.objects.exists() and not events("whatsapp_inbox.channel.connected")


@respx.mock
def test_a_lost_answer_is_neither_connected_nor_not():
    respx.post(CONNECT).mock(side_effect=httpx.ReadTimeout("slow"))
    error = refusal("whatsapp_inbox.channel.connect", WINDOW)
    assert (error.status, error.code) == (503, "whatsapp_inbox.connect_unknown")
    respx.post(CONNECT).mock(return_value=httpx.Response(200, json={"connected": True, "phone_number": 34}))
    assert refusal("whatsapp_inbox.channel.connect", WINDOW).code == "whatsapp_inbox.connect_unknown"
    assert not Channel.objects.exists()


@pytest.mark.parametrize(
    "answer",
    [
        {**CONNECTED, "connected": False},
        {**CONNECTED, "phone_number": "910000000"},
        {**CONNECTED, "phone_number": "+34 910 000 000"},
        {**CONNECTED, "display_name": "x" * 201},
    ],
    ids=["not-connected", "not-international", "spaced", "name-too-long"],
)
@respx.mock
def test_a_200_that_is_not_a_connected_e164_number_keeps_nothing(answer):
    respx.post(CONNECT).mock(return_value=httpx.Response(200, json=answer))
    error = refusal("whatsapp_inbox.channel.connect", WINDOW)
    assert (error.status, error.code) == (503, "whatsapp_inbox.connect_unknown")
    assert not Channel.objects.exists() and not events("whatsapp_inbox.channel.connected")


# ── WHATSAPP_INBOX-F02 Disconnecting (door 12) ──────────────────────────────────────────────────


@respx.mock
def test_disconnecting_leaves_the_business_without_its_number():
    connect(version=3)
    route = respx.post(DISCONNECT).mock(return_value=httpx.Response(200, json={"disconnected": True}))

    assert run("whatsapp_inbox.channel.disconnect").model_dump() == {"disconnected": True}

    assert route.calls.last.request.content == b'{"hub":"tenant-a"}'
    now = run("whatsapp_inbox.channel.get")
    assert (now.status, now.phone_number, now.display_name) == ("not_connected", "", "")
    assert Channel.objects.get().version == 3
    assert events("whatsapp_inbox.channel.disconnected") == [{}]


def test_the_assistant_reads_in_plain_english_that_disconnecting_keeps_the_saved_conversations():
    assert get("whatsapp_inbox.channel.disconnect").ai["description"] == (
        "Disconnect the business's WhatsApp number (erplora.com stops using it): the inbox no longer receives nor "
        "sends until it is connected again from Settings; the saved conversations are kept."
    )


@respx.mock
def test_erplora_without_a_number_leaves_the_business_not_connected_and_says_so_once():
    respx.post(DISCONNECT).mock(return_value=httpx.Response(200, json={"disconnected": False}))
    connect(version=3)  # the Hub still believed it connected
    assert run("whatsapp_inbox.channel.disconnect").disconnected is False
    assert run("whatsapp_inbox.channel.get").status == "not_connected"
    run("whatsapp_inbox.channel.disconnect")
    assert len(events("whatsapp_inbox.channel.disconnected")) == 1


@respx.mock
def test_a_disconnection_erplora_did_not_confirm_changes_nothing_here():
    connect(version=3)
    respx.post(DISCONNECT).mock(side_effect=httpx.ReadTimeout("slow"))
    assert refusal("whatsapp_inbox.channel.disconnect").code == "whatsapp_inbox.disconnect_unknown"
    respx.post(DISCONNECT).mock(side_effect=httpx.ConnectError("refused"))
    assert refusal("whatsapp_inbox.channel.disconnect").code == "whatsapp_inbox.saas_unreachable"
    assert run("whatsapp_inbox.channel.get").status == "connected"


# ── Who may, and nothing held while erplora.com answers ─────────────────────────────────────────


@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
@pytest.mark.parametrize(
    ("name", "payload"),
    [("whatsapp_inbox.channel.prepare", {}), ("whatsapp_inbox.channel.connect", WINDOW), ("whatsapp_inbox.channel.disconnect", {})],
)
def test_only_the_owner_and_the_administrators_connect_or_disconnect(role, name, payload):
    # An employee could disconnect the business's WhatsApp.
    with pytest.raises(PermissionDenied):
        run(name, payload, ctx_for(role))


@HUB_DB_COMMITTED
@pytest.mark.parametrize(
    ("name", "url", "payload", "answer"),
    [
        ("whatsapp_inbox.channel.prepare", CONFIG, {}, CONFIGURED),
        ("whatsapp_inbox.channel.connect", CONNECT, WINDOW, CONNECTED),
        ("whatsapp_inbox.channel.disconnect", DISCONNECT, {}, {"disconnected": True}),
    ],
)
@respx.mock
def test_no_transaction_is_open_while_erplora_answers(name, url, payload, answer):
    seen = []

    def answering(request):
        seen.append(connection.connection.info.transaction_status if connection.connection else None)
        return httpx.Response(200, json=answer)

    respx.post(url).mock(side_effect=answering)
    run(name, payload)
    assert seen and seen[0] in (None, psycopg.pq.TransactionStatus.IDLE)
