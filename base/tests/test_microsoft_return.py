"""The platform's return of the sign-in with Microsoft: it goes on only to the business that signed the state."""

import time
import types
from urllib.parse import parse_qs, urlsplit

import pytest
from django.core import signing
from django.test import RequestFactory

from base import microsoft_return
from base.tenancy.tests import hubs

A = "tenant-a"
PLATFORM = "hubs.localhost:8000"
CALLBACK = "/auth/microsoft/callback"
FORWARDED = {"microsoft_state", "microsoft_code", "microsoft_error", "microsoft_error_description"}


def returned(client, host=PLATFORM, **params):
    return client.get(CALLBACK, params, HTTP_HOST=host)


def query_of(response) -> dict[str, list[str]]:
    return parse_qs(urlsplit(response["Location"]).query)


def test_the_return_address_is_the_platform_hosts_on_the_scheme_and_port_the_business_is_reached_on():
    factory = RequestFactory()

    local = factory.get("/", HTTP_HOST=f"{A}.localhost:8000")
    served = factory.get("/", HTTP_HOST=f"{A}.localhost", secure=True)

    assert microsoft_return.redirect_uri(local) == "http://hubs.localhost:8000/auth/microsoft/callback"
    assert microsoft_return.redirect_uri(served) == "https://hubs.localhost/auth/microsoft/callback"


def test_a_state_says_which_business_started_it_and_a_fresh_reference_each_time():
    state, nonce = microsoft_return.sign_state(A)
    again, other = microsoft_return.sign_state(A)

    assert microsoft_return.read_state(state) == {"hub": A, "nonce": nonce}
    assert nonce != other and state != again
    assert A not in nonce


STATES = {
    "empty": lambda: "",
    "not signed": lambda: "not-a-state",
    "another salt": lambda: signing.dumps({"hub": A, "nonce": "n"}, salt="erplora.hub-pass.v1"),
    "another key": lambda: signing.dumps({"hub": A, "nonce": "n"}, salt=microsoft_return.STATE_SALT, key="another"),
    "no reference": lambda: signing.dumps({"hub": A}, salt=microsoft_return.STATE_SALT),
    "not an object": lambda: signing.dumps(["tenant-a", "n"], salt=microsoft_return.STATE_SALT),
}


# Named, not valued: a signed value carries the second it was made, and parallel workers must collect the same tests.
@pytest.mark.parametrize("kind", STATES)
def test_a_state_not_signed_here_for_the_sign_in_is_no_state(kind):
    assert microsoft_return.read_state(STATES[kind]()) is None


def test_a_state_tampered_with_is_no_state():
    state, _nonce = microsoft_return.sign_state(A)
    head, _, signature = state.rpartition(":")

    other_business = signing.dumps({"hub": "tenant-b", "nonce": _nonce}, salt=microsoft_return.STATE_SALT)
    other_head = other_business.rpartition(":")[0].rpartition(":")[0]
    stamp = head.rpartition(":")[2]

    assert microsoft_return.read_state(f"{head}:{signature[::-1]}") is None
    assert microsoft_return.read_state(f"{other_head}:{stamp}:{signature}") is None


def test_a_state_lasts_ten_minutes(monkeypatch):
    with monkeypatch.context() as past:
        past.setattr(signing, "time", types.SimpleNamespace(time=lambda: time.time() - 601))
        old, _ = microsoft_return.sign_state(A)
    with monkeypatch.context() as past:
        past.setattr(signing, "time", types.SimpleNamespace(time=lambda: time.time() - 590))
        recent, _ = microsoft_return.sign_state(A)

    assert microsoft_return.read_state(old) is None
    assert microsoft_return.read_state(recent) is not None


@pytest.mark.usefixtures("hub_a")
@pytest.mark.django_db(databases=hubs.HUB_DATABASES)
class TestTheReturn:
    def test_microsofts_code_goes_on_to_the_business_that_started_it(self, client):
        state, _ = microsoft_return.sign_state(A)

        response = returned(client, code="the-code", state=state, session_state="s", client_info="c")

        assert response.status_code == 302
        target = urlsplit(response["Location"])
        assert (target.scheme, target.netloc, target.path) == ("http", f"{A}.localhost:8000", "/email_inbox/settings")
        assert query_of(response) == {"microsoft_state": [state], "microsoft_code": ["the-code"]}
        assert response["Referrer-Policy"] == "no-referrer"
        assert "no-store" in response["Cache-Control"]

    def test_microsofts_refusal_goes_on_renamed(self, client):
        state, _ = microsoft_return.sign_state(A)
        description = "AADSTS65001: The user or administrator has not consented to use the application."

        response = returned(client, error="consent_required", error_description=description, state=state)

        assert query_of(response) == {
            "microsoft_state": [state],
            "microsoft_error": ["consent_required"],
            "microsoft_error_description": [description],
        }

    def test_what_goes_on_is_cut_to_its_length(self, client):
        state, _ = microsoft_return.sign_state(A)

        response = returned(client, code="c" * 9000, error_description="d" * 5000, state=state)

        sent = query_of(response)
        assert set(sent) <= FORWARDED
        assert len(sent["microsoft_code"][0]) == microsoft_return.LIMITS["code"]
        assert len(sent["microsoft_error_description"][0]) == microsoft_return.LIMITS["error_description"]

    @pytest.mark.parametrize(
        "extra",
        [
            {"redirect_uri": "https://evil.example/"},
            {"next": "//evil.example/steal"},
            {"domain": "evil.example"},
        ],
    )
    def test_nothing_of_the_request_but_microsofts_answer_says_where_it_goes(self, client, extra):
        state, _ = microsoft_return.sign_state(A)

        response = returned(client, code="c", state=state, **extra)

        assert urlsplit(response["Location"]).netloc == f"{A}.localhost:8000"
        assert set(query_of(response)) == {"microsoft_state", "microsoft_code"}

    def test_the_host_the_request_says_it_came_to_is_not_where_it_goes(self, client):
        state, _ = microsoft_return.sign_state(A)

        response = client.get(
            CALLBACK, {"code": "c", "state": state}, HTTP_HOST=PLATFORM, HTTP_X_FORWARDED_HOST="evil.example"
        )

        assert urlsplit(response["Location"]).netloc == f"{A}.localhost:8000"

    @pytest.mark.parametrize("slug", ["not-registered", "evil.example", "tenant-a.evil.example", "tenant-a@evil.example"])
    def test_a_state_of_a_business_the_registry_does_not_have_goes_nowhere(self, client, slug):
        state = signing.dumps({"hub": slug, "nonce": "n"}, salt=microsoft_return.STATE_SALT)

        response = returned(client, code="c", state=state)

        assert response.status_code == 400
        assert not response.has_header("Location")

    @pytest.mark.parametrize("state", ["", "forged", None])
    def test_without_a_state_signed_here_the_page_says_the_sign_in_expired_and_goes_nowhere(self, client, state):
        params = {"code": "c"} | ({"state": state} if state is not None else {})

        response = returned(client, **params)

        assert response.status_code == 400
        assert not response.has_header("Location")
        page = response.content.decode()
        assert "The sign-in with Microsoft expired" in page
        assert "<script" not in page
        assert response["Referrer-Policy"] == "no-referrer"

    def test_the_expired_page_speaks_spanish_to_a_spanish_browser(self, client):
        response = client.get(CALLBACK, {"state": "forged"}, HTTP_HOST=PLATFORM, HTTP_ACCEPT_LANGUAGE="es")

        assert "El inicio de sesión con Microsoft ha caducado" in response.content.decode()

    def test_the_administrators_approval_comes_back_to_a_page_that_says_people_can_sign_in_now(self, client):
        response = returned(client, admin_consent="True", tenant="t-1", scope="https://graph.microsoft.com/Mail.Send")

        assert response.status_code == 200
        assert not response.has_header("Location")
        page = response.content.decode()
        assert "ERPlora is approved" in page
        assert "<script" not in page

    @pytest.mark.parametrize(
        "declined",
        [
            # As Microsoft documents its admin consent endpoint: the refusal still says it is that flow.
            {"admin_consent": "True", "error": "consent_required", "error_description": "AADSTS65004: The resource owner or authorization server denied the request."},
            {"error": "access_denied", "error_description": "AADSTS65004: User declined to consent to access the app."},
        ],
    )
    def test_an_administrator_who_declines_comes_back_to_a_page_that_says_ERPlora_was_not_approved(self, client, declined):
        response = returned(client, **declined)

        assert response.status_code == 200
        assert not response.has_header("Location")
        page = response.content.decode()
        assert "ERPlora was not approved" in page
        assert "is approved" not in page and "expired" not in page
        assert "<script" not in page
        assert response["Referrer-Policy"] == "no-referrer"

    def test_the_declined_page_speaks_spanish_to_a_spanish_browser(self, client):
        response = client.get(CALLBACK, {"error": "access_denied"}, HTTP_HOST=PLATFORM, HTTP_ACCEPT_LANGUAGE="es")

        assert "ERPlora no se ha aprobado" in response.content.decode()

    def test_a_refusal_of_a_sign_in_of_this_hub_goes_on_to_its_business(self, client):
        state, _ = microsoft_return.sign_state(A)

        response = returned(client, error="access_denied", state=state)

        assert set(query_of(response)) == {"microsoft_state", "microsoft_error"}

    def test_the_administrators_approval_page_speaks_spanish_to_a_spanish_browser(self, client):
        response = client.get(CALLBACK, {"admin_consent": "True"}, HTTP_HOST=PLATFORM, HTTP_ACCEPT_LANGUAGE="es")

        assert "ERPlora ya está aprobada" in response.content.decode()

    def test_a_business_host_has_no_return(self, client):
        state, _ = microsoft_return.sign_state(A)

        response = returned(client, host=f"{A}.localhost:8000", code="c", state=state)

        assert response.status_code == 404

    def test_only_microsofts_redirect_comes_back(self, client):
        state, _ = microsoft_return.sign_state(A)

        response = client.post(CALLBACK, {"code": "c", "state": state}, HTTP_HOST=PLATFORM)

        assert response.status_code == 405
