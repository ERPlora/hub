"""BASE-F108 · «Report a problem» from the user menu, without leaving the hub.

``base.support.report`` sends erplora.com what the person wrote, signed v1 + v2 like ``/internal/auth/redeem``
(``POST {SAAS_INTERNAL_URL}/internal/support/report``), with who and where they are: the SaaS account of the session,
the business (its slug and id), the screen and the browser. erplora.com mails its support mailbox «Reply-To» that
account (ACCOUNTS-F38), so only a session opened with the account may report: a PIN on a shared till has nobody to
answer to. Its limit is erplora.com's, per account (``SUPPORT_REPORT_RATELIMIT``): the hub keeps none.
A refusal of erplora.com, or erplora.com out of reach, is said with the address to write to; never a silent failure.
"""

import json
import re

import httpx
import pytest
import respx

from base import access, registry, signing
from base.access import CREDENTIAL_SESSION_KEY
from base.models import Membership
from base.models.access import TrustedDevice
from base.models.sessions import SessionOwner
from base.tenancy.tests.business import HOST, HUB_DB, A, B, in_business_a
from base.tests.account_sessions import ACCOUNT_ID, account, ana, bea_enters_with_her_pin
from base.tests.conftest import ANA, SECRET
from base.tests.test_access_account import enter
from base.tests.test_access_badge import badge, with_badge
from base.tests.test_access_spa import a_device, with_pin
from base.tests.test_spa import B_HOST
from base.tests.test_support_chat import BROWSER, SAAS

__all__ = ["account", "ana", "in_business_a"]

pytestmark = HUB_DB

URL = "/api/support/report"
DOOR = "/internal/support/report"
SENT = {"reply_to": "ana@example.com"}


@pytest.fixture(autouse=True)
def _support(settings):
    settings.SUPPORT_EMAIL = "support@example.com"


@pytest.fixture
def door():
    """erplora.com's door of the reports, which takes the one it is sent unless the test says otherwise."""
    with respx.mock(assert_all_called=False) as erplora:
        yield erplora.post(SAAS + DOOR).mock(return_value=httpx.Response(200, json=SENT))


def load_the_shell(client) -> None:
    """The SPA's HTML, which the user menu (and its «Report a problem») comes from."""
    assert client.get("/", HTTP_HOST=HOST, HTTP_ACCEPT="text/html").status_code == 200


def forget_the_credential(client) -> None:
    """The session as one opened before ``_log_in`` kept its credential in it."""
    session = client.session
    del session[CREDENTIAL_SESSION_KEY]
    session.save()


def report(client, host=HOST, browser=BROWSER, **body):
    payload = {"subject": "The printer stops", "description": "It prints half a ticket.", "page": "/sales/pos", **body}
    return client.post(URL, json.dumps(payload), content_type="application/json", HTTP_HOST=host, HTTP_USER_AGENT=browser)


class TestSent:
    def test_it_reaches_erplora_com_signed_with_the_account_the_business_the_screen_and_the_browser(
        self, client, account, door
    ):
        response = report(client, subject="  The printer stops  ", description=" It prints half a ticket.\n")

        assert response.status_code == 200, response.content
        assert response.json() == {"reply_to": "ana@example.com"}
        assert door.call_count == 1
        assert json.loads(door.calls.last.request.content) == {
            "account": ACCOUNT_ID,
            "hub": A.key,
            "hub_id": str(registry.hub_id(A.key)),
            "page": "/sales/pos",
            "browser": BROWSER,
            "subject": "The printer stops",
            "description": "It prints half a ticket.",
        }

    def test_the_call_is_signed_v1_and_v2_with_the_shared_secret(self, client, account, door):
        report(client)

        headers, body = door.calls.last.request.headers, door.calls.last.request.content
        timestamp = int(headers[signing.TIMESTAMP_HEADER])
        assert headers["Content-Type"] == "application/json"
        assert headers[signing.SIGNATURE_HEADER] == signing.sign(body, timestamp, SECRET)
        assert headers[signing.SIGNATURE_V2_HEADER] == signing.sign_v2("POST", DOOR, body, timestamp, SECRET)

    def test_a_report_from_another_business_names_that_one(self, client, make_user, saas, spa_manifest, fake_saas, door, hub_b):
        make_user(f"saas:{ACCOUNT_ID}", host=B.key, role=Membership.Role.MANAGER, first_name="Ana")
        fake_saas(body={**ANA, "user_id": ACCOUNT_ID, "locale": "en"})
        assert enter(client, host=B_HOST).status_code == 302

        assert report(client, host=B_HOST).status_code == 200

        sent = json.loads(door.calls.last.request.content)
        assert (sent["hub"], sent["hub_id"]) == (B.key, str(hub_b.id))

    def test_without_a_screen_it_says_none(self, client, account, door):
        report(client, page=None)

        assert json.loads(door.calls.last.request.content)["page"] is None

    def test_a_browser_s_long_name_goes_cut_to_what_erplora_com_keeps(self, client, account, door):
        report(client, browser="x" * 400)

        assert json.loads(door.calls.last.request.content)["browser"] == "x" * 300


class TestOnlyWithTheAccount:
    def test_a_pin_session_on_a_till_cannot_report_and_nothing_leaves(self, client, ana, make_user, door):
        with_pin(ana, "4826")
        bea_enters_with_her_pin(client, make_user)

        response = report(client)

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "base.support_needs_account"
        assert response.json()["error"]["message"] == "Sign in with your erplora.com account to report a problem."
        assert not door.called

    def test_a_pin_session_opened_before_the_session_kept_its_credential_cannot_report(
        self, client, ana, make_user, door
    ):
        # A PIN session of a shift opened before the deploy has no credential in the session; its SessionOwner says PIN.
        # Without the key it is no account's: never the account's by default.
        bea_enters_with_her_pin(client, make_user)
        forget_the_credential(client)
        assert SessionOwner.objects.get(session_id=client.session.session_key).credential == SessionOwner.Credential.PIN

        response = report(client)

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "base.support_needs_account"
        assert not door.called

    def test_a_session_opened_with_the_account_on_a_till_can(self, client, account, door):
        # The way in, not the device: she entered with her erplora.com account on a shared device of the hub.
        owner = SessionOwner.objects.get(session_id=client.session.session_key)
        assert owner.credential == SessionOwner.Credential.ACCOUNT
        assert TrustedDevice.objects.get(pk=owner.device_id).mode == access.SHARED

        assert report(client).status_code == 200
        assert door.call_count == 1

    def test_an_account_session_from_before_gets_its_credential_back_once_the_shell_loads(self, client, account, door):
        # The user menu only exists once the shell loaded: the shell writes in the session what SessionOwner says, so
        # the menu and the operation say the same.
        forget_the_credential(client)
        assert report(client).status_code == 403

        load_the_shell(client)

        assert client.session[CREDENTIAL_SESSION_KEY] == SessionOwner.Credential.ACCOUNT
        assert report(client).status_code == 200
        assert door.call_count == 1

    def test_a_pin_session_from_before_stays_refused_once_the_shell_loads(self, client, ana, make_user, door):
        bea_enters_with_her_pin(client, make_user)
        forget_the_credential(client)

        load_the_shell(client)

        assert client.session[CREDENTIAL_SESSION_KEY] == SessionOwner.Credential.PIN
        response = report(client)
        assert response.status_code == 403
        assert response.json()["error"]["code"] == "base.support_needs_account"
        assert not door.called

    def test_a_person_who_is_no_erplora_com_account_cannot(self, client, make_user, saas, spa_manifest, door):
        # A demo's visitor (``demo:<slug>``) or any local copy without an account behind it.
        client.force_login(make_user(f"demo:{A.key}", host=A.key, role=Membership.Role.OWNER))
        # Its shell says it entered with no PIN (a demo has no SessionOwner): only the missing account stops it.
        load_the_shell(client)
        assert client.session[CREDENTIAL_SESSION_KEY] == SessionOwner.Credential.ACCOUNT

        response = report(client)

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "base.support_needs_account"
        assert not door.called

    def test_a_badge_session_on_a_till_cannot_report_and_nothing_leaves(self, client, ana, make_user, door):
        # A card on a shared till is the device's way in, like a PIN: the browser's erplora.com account is whoever
        # made it a device of the hub, never the person who swiped.
        bea = make_user("saas:2", host=A.key, role=Membership.Role.EMPLOYEE, first_name="Bea")
        a_device(client)
        with_badge(bea, "04a1b2c3")
        assert badge(client, "04a1b2c3").status_code == 200
        assert SessionOwner.objects.get(session_id=client.session.session_key).credential == SessionOwner.Credential.BADGE

        response = report(client)

        assert response.status_code == 403
        assert response.json()["error"]["code"] == "base.support_needs_account"
        assert not door.called

    def test_the_platform_s_staff_on_hubs_erplora_com_cannot_report_and_nothing_leaves(
        self, client, saas, spa_manifest, fake_saas, door
    ):
        # The staff's session on hubs.erplora.com is opened with their account too, but it is no customer's: no
        # report leaves it, with or without a hub chosen for the admin.
        from base.tests.test_auth_views import DEEP_LINK, PLATFORM, ROOT, callback

        fake_saas(body=ROOT)
        assert callback(client, {"code": "c1", "next": DEEP_LINK}, PLATFORM).status_code == 302
        assert client.session[CREDENTIAL_SESSION_KEY] == SessionOwner.Credential.ACCOUNT
        for chosen in (False, True):
            if chosen:
                assert client.get(DEEP_LINK, HTTP_HOST=PLATFORM).status_code == 302
            payload = {"subject": "The printer stops", "description": "It prints half a ticket."}
            response = client.post(URL, json.dumps(payload), content_type="application/json", HTTP_HOST=PLATFORM)
            # Without a hub chosen, the platform host sends everything to the admin; with one, the operation refuses.
            assert response.status_code in (302, 401, 403, 404), (chosen, response.status_code, response.content[:200])
            assert not door.called, chosen

    def test_without_a_session_it_is_refused(self, client, saas, door):
        assert report(client).status_code in (401, 403)
        assert not door.called


class TestRefused:
    @pytest.mark.parametrize(
        ("body", "field"),
        [
            ({"subject": "   "}, "subject"),
            ({"description": "  "}, "description"),
            ({"subject": "x" * 151}, "subject"),
            ({"description": "x" * 5001}, "description"),
        ],
    )
    def test_what_is_missing_or_too_long_is_a_422_on_its_field_and_nothing_leaves(self, client, account, door, body, field):
        response = report(client, **body)

        assert response.status_code == 422
        assert field in response.json()["error"]["fields"]
        assert not door.called

    def test_erplora_com_s_limit_is_said_as_too_many_attempts(self, client, account, door):
        refused = {"error": {"code": "accounts.too_many_attempts", "message": "Too many attempts."}}
        door.mock(return_value=httpx.Response(429, json=refused))

        response = report(client)

        assert response.status_code == 429
        error = response.json()["error"]
        assert error["code"] == "base.too_many_attempts"
        assert error["message"] == "Too many attempts. Please try again in a few minutes."

    @pytest.mark.parametrize(
        "answer",
        [
            {"side_effect": httpx.ConnectError("refused")},
            {"side_effect": httpx.ReadTimeout("timed out")},
            {"return_value": httpx.Response(503, json={"error": {"code": "accounts.report_not_sent", "message": "No."}})},
            {"return_value": httpx.Response(500, html="<html>Server Error</html>")},
            {"return_value": httpx.Response(401, json={"error": {"code": "unauthorized", "message": "No."}})},
            {"return_value": httpx.Response(403, json={"error": {"code": "accounts.not_a_member", "message": "No."}})},
            {"return_value": httpx.Response(200, json={"unexpected": True})},
            {"return_value": httpx.Response(200, json={"reply_to": ""})},
        ],
    )
    def test_erplora_com_out_of_reach_or_refusing_is_said_with_the_address_to_write_to(
        self, client, account, door, caplog, answer
    ):
        door.mock(**answer)

        response = report(client)

        assert response.status_code == 503
        error = response.json()["error"]
        assert error["code"] == "base.report_not_sent"
        assert "support@example.com" in error["message"]
        assert DOOR in caplog.text

    def test_the_text_is_never_logged(self, client, account, door, caplog):
        door.mock(side_effect=httpx.ConnectError("refused"))
        caplog.set_level("INFO")

        report(client, description="My card is 4242 4242 4242 4242")

        # Read without the logger's own «services.py:4332»: that line number can be any four digits (hub#796).
        logged = re.sub(r"\S+\.py:\d+", "", caplog.text)
        assert "My card" not in logged and "4242" not in logged

    def test_the_messages_speak_spanish_to_a_spanish_person(self, client, account, door, settings):
        door.mock(side_effect=httpx.ConnectError("refused"))
        # Her language in this browser (the cookie entering left, here in English, as she would change it).
        client.cookies[settings.LANGUAGE_COOKIE_NAME] = "es"

        response = client.post(URL, json.dumps({"subject": "S", "description": "D"}), content_type="application/json", HTTP_HOST=HOST)

        assert response.json()["error"]["message"] == (
            "No hemos podido enviar tu informe. Escríbenos directamente a support@example.com."
        )
