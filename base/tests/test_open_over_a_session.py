"""«Open» and «Accept and enter» on erplora.com in a browser where somebody is already in the business (BASE-F53).

The business opens as whoever is signed in on erplora.com, never as whoever happened to be in: the jump goes on to
erplora.com's one-time code and the callback compares the two. The same person keeps the session they had (no PIN,
nothing asked, their other tabs untouched); another person's entry ends the session that was open and opens theirs.

Javi is in, by PIN, on a till of ``hub_a``; Bea is the one erplora.com vouches for.
"""

import datetime as dt
import json

import pytest
from django.contrib.sessions.models import Session
from django.utils import timezone

from base import access
from base.models import Hub, Membership
from base.models.access import AccessSettings, TrustedDevice
from base.models.sessions import SessionOwner
from base.tenancy.context import use_hub
from base.tests.test_access_account import enter
from base.tests.test_access_entry import SAAS_LOGIN, TILL_ACCOUNT, a_device, as_a_browser, page, query, till_asks, with_pin
from base.tests.test_auth_views import A, B, HOST, ON_HUB_A, host_of

pytestmark = ON_HUB_A

JAVI = {"user_id": "1", "email": "javi@example.com", "name": "Javi", "locale": "es", "role": "hub_employee"}
BEA = {"user_id": "2", "email": "bea@example.com", "name": "Bea", "locale": "es", "role": "hub_manager"}
#: How a browser says who sent it to ``/auth/login``: erplora.com, a site of nobody's, the address typed or opened by
#: another app, a browser that does not say.
FROM_OUTSIDE = {"erplora.com": "same-site", "a foreign link": "cross-site", "typed": "none", "not said": None}


@pytest.fixture
def javi(make_user, saas):
    return make_user("saas:1", host=A, role="hub_employee", first_name="Javi")


@pytest.fixture
def javi_in(client, javi, hub_a):
    """Javi, in the business by PIN on this browser; gives the key of his session."""
    with use_hub(hub_a):
        a_device(client)
        person = str(with_pin(javi).pk)
    body = json.dumps({"person": person, "pin": "4826", "next": "/"})
    assert client.post("/auth/pin", body, content_type="application/json", HTTP_HOST=HOST).status_code == 200
    return client.session.session_key


def to_open(client, next_path="/", site="same-site"):
    """Where erplora.com's «Open» goes: the hub's ``/auth/login``."""
    sent_by = {} if site is None else {"HTTP_SEC_FETCH_SITE": site}
    return client.get("/auth/login", {"next": next_path}, HTTP_HOST=HOST, **sent_by)


def back_from(client, jump, next_path="/"):
    """erplora.com's form after ``jump``, with its one-time code."""
    return client.post("/auth/callback", {"code": "c1", "next": next_path, "state": query(jump)["state"]}, HTTP_HOST=HOST)


def who_is_in(client) -> tuple[str, str] | None:
    """The name and the role of whoever the business says is in."""
    user = client.get("/api/me", HTTP_HOST=HOST).json()["user"]
    if user is None:
        return None
    username = f"saas:{client.session['saas_user_id']}"
    return user["label"], Membership.objects.get(user__username=username, host=A).role


class TestAnotherPersonIsIn:
    @pytest.mark.parametrize("known", [False, True], ids=["accepting the invitation", "opening the business"])
    def test_whoever_comes_from_erplora_com_enters_with_their_role(self, client, javi_in, make_user, fake_saas, known):
        if known:
            make_user("saas:2", host=A, role="hub_manager", first_name="Bea")
        fake_saas(body=BEA)
        jump = to_open(client, "/sale/pos")
        assert jump["Location"].startswith(f"{SAAS_LOGIN}?hub={A}&next=/sale/pos&state=")
        answer = back_from(client, jump, "/sale/pos")
        # The business enters its tills by PIN and Bea has none yet: she chooses it on her way in.
        assert answer["Location"] == "/pin/setup?next=%2Fsale%2Fpos"
        assert who_is_in(client) == ("Bea", "hub_manager")

    def test_the_session_that_was_open_ends_and_leaves_nothing_behind(self, client, javi_in, fake_saas):
        fake_saas(body=BEA)
        back_from(client, to_open(client))
        assert not Session.objects.filter(session_key=javi_in).exists()
        [owner] = SessionOwner.objects.all()
        assert (owner.session_id, owner.saas_user_id) == (client.session.session_key, "2")

    def test_the_session_that_was_open_is_whole_until_the_other_person_is_identified(self, client, javi_in, fake_saas):
        fake_saas(body=BEA)
        to_open(client)
        assert client.session.session_key == javi_in
        assert who_is_in(client) == ("Javi", "hub_employee")

    @pytest.mark.parametrize("mode", access.DEVICE_MODES)
    @pytest.mark.parametrize("policy", [access.PER_SHIFT, access.NEVER])
    def test_on_every_kind_of_device(self, client, javi_in, hub_a, fake_saas, mode, policy):
        with use_hub(hub_a):
            TrustedDevice.objects.update(mode=mode)
            AccessSettings.objects.create(pin_policy=policy)
        fake_saas(body=BEA)
        back_from(client, to_open(client))
        assert who_is_in(client) == ("Bea", "hub_manager")


class TestTheSamePersonIsIn:
    def test_the_business_opens_with_the_session_they_had_and_nothing_asked(self, client, javi_in, fake_saas):
        fake_saas(body=JAVI)
        answer = back_from(client, to_open(client, "/sale/pos"), "/sale/pos")
        assert (answer.status_code, answer["Location"]) == (302, "/sale/pos")
        assert client.session.session_key == javi_in
        assert who_is_in(client) == ("Javi", "hub_employee")

    def test_somebody_who_left_their_pin_for_later_is_not_asked_for_it_again(self, client, javi, hub_a, make_user, fake_saas):
        with use_hub(hub_a):
            with_pin(make_user("saas:9", host=A))
        fake_saas(body=JAVI)
        assert enter(client)["Location"].startswith("/pin/setup")
        assert back_from(client, to_open(client))["Location"] == "/"

    def test_erplora_com_keeps_their_session_there(self, client, javi_in):
        # They are working in its panel: a till's jump would sign them out of it.
        assert till_asks(to_open(client)) == {}

    @pytest.mark.parametrize("mode", access.DEVICE_MODES)
    @pytest.mark.parametrize("policy", [access.PER_SHIFT, access.NEVER])
    def test_no_kind_of_device_asks_them_for_the_pin(self, client, javi_in, hub_a, fake_saas, mode, policy):
        with use_hub(hub_a):
            TrustedDevice.objects.update(mode=mode)
            AccessSettings.objects.create(pin_policy=policy)
        fake_saas(body=JAVI)
        assert back_from(client, to_open(client))["Location"] == "/"
        assert who_is_in(client) == ("Javi", "hub_employee")

    def test_enter_with_your_account_still_asks_for_the_credentials(self, client, javi_in, fake_saas):
        fake_saas(body=JAVI)
        jump = client.get("/auth/login", {"next": "/", "account": "1"}, HTTP_HOST=HOST)
        assert till_asks(jump) == TILL_ACCOUNT
        back_from(client, jump)
        assert SessionOwner.objects.get().credential == SessionOwner.Credential.ACCOUNT


class TestNobodyIsIn:
    @pytest.mark.parametrize("site", FROM_OUTSIDE.values(), ids=FROM_OUTSIDE)
    def test_a_till_still_asks_who_it_is(self, client, javi_in, site):
        as_a_browser(client, client.post("/auth/logout", HTTP_HOST=HOST))
        assert to_open(client, site=site)["Location"] == "/login?next=%2F"

    def test_whose_session_ended_on_the_way_enters_with_the_account(self, client, javi_in, fake_saas):
        jump = to_open(client)
        Session.objects.all().delete()
        fake_saas(body=JAVI)
        back_from(client, jump)
        assert who_is_in(client) == ("Javi", "hub_employee")


class TestWithoutComingFromErploraCom:
    def test_the_address_of_the_business_opens_as_whoever_is_in(self, client, javi_in, spa_manifest):
        assert page(client, "/").status_code == 200
        assert client.session.session_key == javi_in

    def test_a_link_of_the_business_s_own_pages_opens_as_whoever_is_in(self, client, javi_in):
        # «Log in» on its website, or the shell's gate in a tab left behind.
        assert to_open(client, "/sale/pos", site="same-origin")["Location"] == "/sale/pos"

    def test_a_demo_has_no_account_behind_and_opens_as_whoever_is_in(self, client, hub_b, make_user):
        expires_at = timezone.now() + dt.timedelta(hours=1)
        Hub.objects.filter(pk=hub_b.pk).update(is_demo=True, demo_session_key="visitor", expires_at=expires_at)
        visitor = make_user("visitor", host=B)
        with use_hub(hub_b):
            a_device(client)
            with_pin(visitor)
        client.force_login(visitor)
        response = client.get("/auth/login", {"next": "/"}, HTTP_HOST=host_of(B), HTTP_SEC_FETCH_SITE="same-site")
        assert response["Location"] == "/"


class TestWhatDoesNotIdentifyAnybody:
    def test_a_spent_or_expired_pass_leaves_the_session_that_was_open(self, client, javi_in, fake_saas):
        fake_saas(status=400, body={"error": {"code": "invalid_code", "message": "Used"}})
        answer = back_from(client, to_open(client))
        assert query(answer)["error"] == "invalid_code"
        assert client.session.session_key == javi_in
        assert who_is_in(client) == ("Javi", "hub_employee")

    @pytest.mark.parametrize("site", FROM_OUTSIDE.values(), ids=FROM_OUTSIDE)
    def test_a_foreign_link_only_leads_to_erplora_com_s_own_session(self, client, javi_in, site):
        # Whatever the link carries, who enters is only ever whom erplora.com's code says.
        sent_by = {} if site is None else {"HTTP_SEC_FETCH_SITE": site}
        link = {"next": "/", "user": "2", "user_id": "2", "state": "mine", "code": "c1"}
        jump = client.get("/auth/login", link, HTTP_HOST=HOST, **sent_by)
        assert set(query(jump)) == {"hub", "next", "state"}
        assert query(jump)["state"] != "mine"
        assert client.session.session_key == javi_in

    def test_a_foreign_form_with_somebody_else_s_pass_changes_nobody(self, client, javi_in, fake_saas):
        fake = fake_saas(body=BEA)
        to_open(client)
        forged = client.post("/auth/callback", {"code": "c1", "next": "/", "state": "mine"}, HTTP_HOST=HOST)
        assert forged.status_code == 403
        assert fake.calls == []
        assert client.session.session_key == javi_in
