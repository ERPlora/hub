"""The way in of a browser without a session: the PIN pad or erplora.com's sign-in.

A page of the hub loaded without a session goes to the hub's «Access» (``/login``) when this browser is a shared device
of the hub, of a business that asks, with somebody to choose on its grid (saying, if so, that the session ended:
«ended»), or when another device's entry ended it («device_limit», the plan covers fewer devices). Anywhere else it
goes, as before, straight to erplora.com's sign-in for this hub, which brings the person back while its own session
lives. After an entry with the account on a device that asks,
in a business that already enters by PIN, a person without one is asked to choose it first (``/pin/setup``), and may
leave it for later.

The hub is ``hub_a``, on a database of its own as every business is: its devices, PINs and settings are written and
read there, inside its context.
"""

from urllib.parse import parse_qs, urlsplit

import pytest
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.contrib.sessions.models import Session
from django.utils import timezone

from base import access
from base.models.access import AccessSettings, Credential, TrustedDevice
from base.tenancy.context import use_hub
from base.tests.test_access_account import enter
from base.tests.test_auth_views import A, B, HOST, ON_HUB_A, demo, host_of  # noqa: F401 (demo: a fixture)
from base.tests.test_middleware import through_the_jump

pytestmark = ON_HUB_A
SAAS_LOGIN = "http://localhost:8001/hub-login/"


def a_device(client, mode=access.SHARED, **fields) -> TrustedDevice:
    token = access.new_device_token()
    device = TrustedDevice.objects.create(
        token_digest=access.token_digest(token), mode=mode, last_entry_at=timezone.now(), **fields
    )
    client.cookies[access.DEVICE_COOKIE] = token
    return device


def with_pin(user, digits="4826"):
    return Credential.objects.create(username=user.username, pin_hash=make_password(digits, hasher="argon2"))


def page(client, path="/sale/pos"):
    return client.get(path, HTTP_HOST=HOST, HTTP_ACCEPT="text/html")


def as_a_browser(client, response) -> None:
    """Forget the cookies ``response`` deletes, as a browser does: the test client keeps sending them empty."""
    for name, morsel in response.cookies.items():
        if morsel["max-age"] == 0:
            client.cookies.pop(name, None)


def query(response) -> dict:
    return {key: values[0] for key, values in parse_qs(urlsplit(response["Location"]).query).items()}


#: What a till's jump asks of erplora.com: no session kept after it, and from «Enter with your account» the
#: credentials again (OIDC's ``prompt=login``).
TILL = {"device": "shared"}
TILL_ACCOUNT = {"prompt": "login", "device": "shared"}


def till_asks(response) -> dict:
    """What the jump of ``response`` asks of erplora.com as a till's, or nothing."""
    return {key: value for key, value in query(response).items() if key in TILL_ACCOUNT}


@pytest.fixture
def ana(make_user, saas):
    return make_user("saas:1", host=A, first_name="Ana")


class TestThePinPadOrTheSaas:
    def test_a_shared_device_with_somebody_to_choose_goes_to_the_hub_s_access(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        response = page(client)
        assert response.status_code == 302
        assert response["Location"].startswith("/login?")
        assert query(response) == {"next": "/sale/pos"}

    @pytest.mark.parametrize("how", ["no_device", "personal", "never", "nobody_with_a_pin"])
    def test_anywhere_else_straight_to_the_saas_sign_in_as_before(self, client, ana, hub_a, how):
        with use_hub(hub_a):
            if how != "no_device":
                a_device(client, mode=access.PERSONAL if how == "personal" else access.SHARED)
            if how == "never":
                AccessSettings.objects.create(pin_policy=access.NEVER)
            if how != "nobody_with_a_pin":
                with_pin(ana)
        response = through_the_jump(client, page(client), HOST)
        assert response["Location"].startswith(f"{SAAS_LOGIN}?hub={A}&next=/sale/pos&state=")
        assert till_asks(response) == (TILL if how == "no_device" else {})

    def test_a_new_browser_of_a_business_nobody_of_which_has_a_pin_is_no_till(self, client, ana, hub_a):
        response = through_the_jump(client, page(client), HOST)
        assert till_asks(response) == {}

    def test_the_access_page_itself_is_the_spa_without_a_session(self, client, ana, spa_manifest, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        response = page(client, "/login?next=/sale/pos")
        assert response.status_code == 200
        assert b'id="session-me"' in response.content

    def test_the_shell_s_gate_takes_the_same_way(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        response = client.get("/auth/login", {"next": "/sale/pos"}, HTTP_HOST=HOST)
        assert response["Location"].startswith("/login?")

    def test_open_on_erplora_com_with_somebody_already_in_goes_on_without_the_pin(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        client.force_login(ana)
        response = client.get("/auth/login", {"next": "/sale/pos"}, HTTP_HOST=HOST)
        assert response["Location"] == "/sale/pos"

    def test_open_on_erplora_com_off_a_till_still_enters_as_erplora_com_s_person(self, client, ana, hub_a):
        # Whoever is signed in on erplora.com may be somebody else: their code opens their own session.
        with use_hub(hub_a):
            a_device(client, mode=access.PERSONAL)
            with_pin(ana)
        client.force_login(ana)
        response = client.get("/auth/login", {"next": "/sale/pos"}, HTTP_HOST=HOST)
        assert response["Location"].startswith(SAAS_LOGIN)

    def test_enter_with_the_account_with_somebody_already_in_still_asks_for_the_credentials(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        client.force_login(ana)
        response = client.get("/auth/login", {"next": "/sale/pos", "account": "1"}, HTTP_HOST=HOST)
        assert till_asks(response) == TILL_ACCOUNT

    def test_enter_with_the_account_from_the_access_page_asks_erplora_com_for_the_credentials(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        response = client.get("/auth/login", {"next": "/sale/pos", "account": "1"}, HTTP_HOST=HOST)
        assert response["Location"].startswith(f"{SAAS_LOGIN}?hub={A}&next=/sale/pos&state=")
        assert till_asks(response) == TILL_ACCOUNT

    def test_enter_with_the_account_on_a_personal_device_keeps_erplora_com_s_session(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client, mode=access.PERSONAL)
            with_pin(ana)
        response = client.get("/auth/login", {"next": "/sale/pos", "account": "1"}, HTTP_HOST=HOST)
        assert till_asks(response) == {}

    def test_a_till_s_jump_that_failed_is_a_till_s_jump_again(self, client, ana, hub_a, fake_saas):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        jump = client.get("/auth/login", {"next": "/", "account": "1"}, HTTP_HOST=HOST)
        fake_saas(status=400, body={"error": {"code": "invalid_code", "message": "Used"}})
        retry = client.post("/auth/callback", {"code": "c1", "next": "/", "state": query(jump)["state"]}, HTTP_HOST=HOST)
        assert query(retry)["error"] == "invalid_code"
        assert till_asks(retry) == TILL

    def test_a_till_s_jump_sent_back_for_a_deactivated_user_is_a_till_s_jump_again(self, client, ana, hub_a, fake_saas):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        get_user_model().objects.create_user("saas:42", is_active=False)
        jump = client.get("/auth/login", {"next": "/", "account": "1"}, HTTP_HOST=HOST)
        fake_saas()
        back = client.post("/auth/callback", {"code": "c1", "next": "/", "state": query(jump)["state"]}, HTTP_HOST=HOST)
        assert query(back)["error"] == "user_inactive"
        assert till_asks(back) == TILL

    def test_a_demo_still_jumps_to_its_own_door(self, client, ana, demo):
        response = client.get("/demo/items", HTTP_HOST=host_of(demo), HTTP_ACCEPT="text/html")
        assert "/demo/enter/" in through_the_jump(client, response, host_of(demo))["Location"]


class TestWhatTheAccessPageSays:
    def test_a_session_that_ended_on_a_till_says_so_on_its_pin_pad(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        client.force_login(ana)
        Session.objects.all().delete()
        response = page(client)
        assert response["Location"].startswith("/login?")
        assert query(response) == {"next": "/sale/pos", "notice": "ended"}

    @pytest.mark.parametrize("call", ["/api/live", "/api/me"])
    def test_an_open_till_that_hears_its_session_ended_still_says_so_on_its_pin_pad(self, client, ana, hub_a, call):
        # The open page hears the end first: its live stream reconnects (or a call goes out), and the 401 makes the SDK
        # reload it. That reload is the page load that ends at the PIN pad, with whatever cookies the call left.
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        client.force_login(ana)
        Session.objects.all().delete()
        as_a_browser(client, client.get(call, HTTP_HOST=HOST))
        assert query(page(client)) == {"next": "/sale/pos", "notice": "ended"}

    @pytest.mark.parametrize("device", ["none", "personal"])
    def test_a_session_that_ended_where_the_pin_is_not_offered_goes_on_to_erplora_com(self, client, ana, hub_a, device):
        # erplora.com's sign-in brings the person straight back when its own session is alive (BASE-F13), as before.
        if device == "personal":
            with use_hub(hub_a):
                a_device(client, mode=access.PERSONAL)
        client.force_login(ana)
        Session.objects.all().delete()
        assert through_the_jump(client, page(client), HOST)["Location"].startswith(SAAS_LOGIN)

    def test_another_device_s_entry_says_the_plan_covers_fewer_devices(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client, mode=access.PERSONAL, ended_reason=TrustedDevice.EndedReason.DEVICE_LIMIT)
        response = page(client)
        assert query(response) == {"next": "/sale/pos", "notice": "device_limit"}

    def test_a_browser_that_never_had_a_session_hears_nothing(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        assert "notice" not in query(page(client))


class TestChoosingAPinAfterTheAccount:
    """``fake_saas`` vouches for Ana (``saas:42``); Bea already enters this hub's tills with her PIN."""

    @pytest.fixture
    def bea_has_a_pin(self, make_user, hub_a):
        bea = make_user("saas:2", host=A, first_name="Bea")
        with use_hub(hub_a):
            with_pin(bea, "9071")

    def test_a_person_without_a_pin_on_a_device_that_asks_is_asked_to_choose_one_first(self, client, fake_saas, bea_has_a_pin):
        fake_saas()
        response = enter(client, "/sale/pos")
        assert response["Location"] == "/pin/setup?next=%2Fsale%2Fpos"

    def test_a_business_nobody_of_which_has_a_pin_is_never_asked(self, client, fake_saas, make_user, hub_b):
        fake_saas()
        bruno = make_user("saas:7", host=B)
        with use_hub(hub_b):
            with_pin(bruno, "9071")  # another hub's PIN says nothing of this one
        assert enter(client, "/sale/pos")["Location"] == "/sale/pos"

    def test_a_person_with_a_pin_goes_on_to_next(self, client, fake_saas, bea_has_a_pin, hub_a):
        fake_saas()
        enter(client, "/sale/pos")
        with use_hub(hub_a):
            Credential.objects.create(username="saas:42", pin_hash=make_password("4826", hasher="argon2"))
        assert enter(client, "/sale/pos")["Location"] == "/sale/pos"

    @pytest.mark.parametrize("how", ["personal", "never"])
    def test_where_the_pin_is_not_offered_it_goes_on_to_next(self, client, fake_saas, bea_has_a_pin, hub_a, how):
        fake_saas()
        enter(client, "/sale/pos")
        with use_hub(hub_a):
            if how == "personal":
                TrustedDevice.objects.update(mode=access.PERSONAL)
            else:
                AccessSettings.objects.create(pin_policy=access.NEVER)
        assert enter(client, "/sale/pos")["Location"] == "/sale/pos"


class TestSigningOut:
    def test_on_a_device_with_the_pin_pad_it_goes_back_to_the_pin_pad(self, client, ana, hub_a):
        with use_hub(hub_a):
            a_device(client)
            with_pin(ana)
        client.force_login(ana)
        response = client.post("/auth/logout", HTTP_HOST=HOST)
        assert (response.status_code, response["Location"]) == (302, "/login")
        assert not Session.objects.exists()

    def test_anywhere_else_it_goes_on_to_erplora_com_which_asks_before_closing_its_own_session(self, client, ana):
        client.force_login(ana)
        response = client.post("/auth/logout", HTTP_HOST=HOST)
        # erplora.com's «Sign out of erplora.com?» (saas `accounts/frontend/pages/SignOutPage.vue`, ACCOUNTS-F09), never
        # allauth's old `/accounts/logout/`, a 404 since the SaaS runs headless (saas `accounts/tests/test_login.py`).
        assert (response.status_code, response["Location"]) == (302, "http://localhost:8001/logout")
        assert not Session.objects.exists()
