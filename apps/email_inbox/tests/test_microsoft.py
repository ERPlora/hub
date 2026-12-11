"""The access tokens of a Microsoft mailbox (``microsoft``): taken from the grant its sign-in left while they last,
renewed with its refresh token (and the grant renewed with it), and what Microsoft's refusals mean: a grant no longer
valid is a refused password (the account waits to be signed in again), ERPlora's own application refused or Microsoft
silent is a server that does not answer. Against the fake Microsoft of ``fake_microsoft``."""

import json
import logging
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest

from apps.email_inbox import mailserver, microsoft
from apps.email_inbox.tests.fake_microsoft import CLIENT_ID, REDIRECT, fake_microsoft, token_error

#: The fixture this module takes from the fake Microsoft.
__all__ = ["fake_microsoft"]

USER = "ana@salon.example"


def refresh_tokens_of(grant: str) -> set[str]:
    return {entry["secret"] for entry in json.loads(grant)["RefreshToken"].values()}


def test_a_grant_gives_its_access_token_without_asking_microsoft_while_it_lasts(fake_microsoft):
    grant = fake_microsoft.grant(USER)

    access, renewed = microsoft.token(grant)

    assert access.startswith("access-")
    assert renewed is None
    assert fake_microsoft.refreshes == 0


def test_a_renewal_gives_a_new_access_token_and_the_grant_with_the_new_refresh_token(fake_microsoft):
    grant = fake_microsoft.grant(USER)
    first, _ = microsoft.token(grant)

    access, renewed = microsoft.token(grant, force=True)

    assert access != first
    assert renewed is not None
    assert refresh_tokens_of(renewed) != refresh_tokens_of(grant)
    assert fake_microsoft.refreshes == 1
    assert microsoft.token(renewed) == (access, None)


def test_an_access_token_about_to_run_out_is_renewed(fake_microsoft):
    fake_microsoft.expires_in = 60
    grant = fake_microsoft.grant(USER)

    _access, renewed = microsoft.token(grant)

    assert renewed is not None
    assert fake_microsoft.refreshes == 1


@pytest.mark.parametrize(
    ("error", "suberror"),
    [
        ("invalid_grant", "bad_token"),
        ("invalid_grant", ""),
        ("interaction_required", "consent_required"),
        ("interaction_required", ""),
    ],
)
def test_a_grant_microsoft_no_longer_takes_is_a_refused_password_with_microsofts_words(fake_microsoft, error, suberror):
    grant = fake_microsoft.grant(USER)
    description = "AADSTS50173: The provided grant has expired due to it being revoked.\r\nTrace ID: 7"
    fake_microsoft.answer_token(token_error(error, description, suberror=suberror))

    with pytest.raises(mailserver.PasswordRejected) as refused:
        microsoft.token(grant, force=True)

    assert refused.value.message == "AADSTS50173: The provided grant has expired due to it being revoked."


@pytest.mark.parametrize("grant", ["", "{not a grant"])
def test_a_grant_with_nothing_to_renew_is_a_refused_password(fake_microsoft, grant):
    with pytest.raises(mailserver.PasswordRejected):
        microsoft.token(grant)


@pytest.mark.parametrize("error", ["invalid_client", "unauthorized_client"])
def test_erploras_own_application_refused_is_the_platforms_fault_said_in_its_own_words_and_logged(
    fake_microsoft, caplog, error
):
    grant = fake_microsoft.grant(USER)
    fake_microsoft.answer_token(token_error(error, "AADSTS7000222: The provided client secret keys are expired."))

    with caplog.at_level(logging.ERROR, logger=microsoft.__name__), pytest.raises(microsoft.ApplicationRefused) as failed:
        microsoft.token(grant, force=True)

    assert not isinstance(failed.value, (mailserver.PasswordRejected, mailserver.Unreachable))
    assert failed.value.message == "This Hub cannot reach Microsoft mailboxes right now."
    [record] = [record for record in caplog.records if record.name == microsoft.__name__]
    assert record.levelno == logging.ERROR
    assert "AADSTS7000222" in record.getMessage()
    assert grant not in caplog.text


@pytest.mark.parametrize(
    "answer",
    [
        token_error("temporarily_unavailable", "AADSTS90033: A transient error has occurred."),
        httpx.Response(503, text="Service Unavailable"),
        httpx.ConnectTimeout("timed out"),
    ],
)
def test_microsoft_silent_or_busy_is_a_server_that_does_not_answer(fake_microsoft, answer):
    grant = fake_microsoft.grant(USER)
    fake_microsoft.answer_token(answer)

    with pytest.raises(mailserver.Unreachable) as failed:
        microsoft.token(grant, force=True)

    assert not isinstance(failed.value, mailserver.PasswordRejected)
    assert failed.value.message


@pytest.mark.parametrize("answer", [{"error": ""}, {"error": "", "error_description": ""}])
def test_a_refusal_that_says_nothing_is_a_server_that_does_not_answer(fake_microsoft, answer):
    grant = fake_microsoft.grant(USER)
    fake_microsoft.answer_token(httpx.Response(400, json=answer))

    with pytest.raises(mailserver.Unreachable) as failed:
        microsoft.token(grant, force=True)

    assert not isinstance(failed.value, mailserver.PasswordRejected)


def test_without_erploras_application_nothing_is_asked_and_it_is_logged(fake_microsoft, settings, caplog):
    grant = fake_microsoft.grant(USER)
    settings.MICROSOFT_CLIENT_SECRET = ""

    with caplog.at_level(logging.ERROR, logger=microsoft.__name__), pytest.raises(microsoft.ApplicationRefused):
        microsoft.token(grant)

    assert not microsoft.configured()
    assert fake_microsoft.requests == []
    assert [record.levelno for record in caplog.records if record.name == microsoft.__name__] == [logging.ERROR]


def test_microsofts_sign_in_addresses_are_read_once(fake_microsoft):
    grant = fake_microsoft.grant(USER)
    before = fake_microsoft.discoveries

    microsoft.token(grant)
    microsoft.token(grant, force=True)

    assert microsoft.configured()
    assert fake_microsoft.discoveries - before == 1


# Signing in: the page of Microsoft, and the code it comes back with


def asked(flow: dict) -> dict[str, str]:
    """What the sign-in asks Microsoft's page for, from the address it opens."""
    return {key: values[0] for key, values in parse_qs(urlsplit(flow["auth_uri"]).query).items()}


def test_a_work_account_is_asked_to_read_and_send_its_mail_and_the_shared_mailboxes(fake_microsoft):
    flow = microsoft.begin(REDIRECT, "state-1", "work", "")

    query = asked(flow)
    assert set(query["scope"].split()) == {
        *(f"https://graph.microsoft.com/{scope}" for scope in ("Mail.ReadWrite", "Mail.ReadWrite.Shared")),
        *(f"https://graph.microsoft.com/{scope}" for scope in ("Mail.Send", "Mail.Send.Shared")),
        "openid",
        "profile",
        "offline_access",
    }
    assert (query["state"], query["prompt"], query["redirect_uri"]) == ("state-1", "select_account", REDIRECT)
    assert query["code_challenge_method"] == "S256"
    assert "login_hint" not in query
    assert flow["code_verifier"] and flow["code_verifier"] not in flow["auth_uri"]


def test_a_personal_account_is_asked_without_shared_mailboxes_and_for_its_own_address(fake_microsoft):
    flow = microsoft.begin(REDIRECT, "state-1", "personal", "ana@outlook.com")

    query = asked(flow)
    assert set(query["scope"].split()) == {
        "https://graph.microsoft.com/Mail.ReadWrite",
        "https://graph.microsoft.com/Mail.Send",
        "openid",
        "profile",
        "offline_access",
    }
    assert query["login_hint"] == "ana@outlook.com"


def test_the_code_gives_the_grant_and_who_signed_in(fake_microsoft):
    flow = microsoft.begin(REDIRECT, "state-1", "work", "")
    returned = fake_microsoft.authorize(flow["auth_uri"], USER)

    grant = microsoft.redeem(flow, returned)

    assert (grant.signed_in_as, grant.personal) == (USER, False)
    access, renewed = microsoft.token(grant.cache)
    assert access.startswith("access-") and renewed is None
    assert grant.cache not in repr(grant)


def test_a_personal_account_says_it_is_one(fake_microsoft):
    flow = microsoft.begin(REDIRECT, "state-1", "personal", "ana@outlook.com")

    grant = microsoft.redeem(flow, fake_microsoft.authorize(flow["auth_uri"], "ana@outlook.com", personal=True))

    assert (grant.signed_in_as, grant.personal) == ("ana@outlook.com", True)


def test_a_code_already_redeemed_is_an_expired_sign_in(fake_microsoft):
    flow = microsoft.begin(REDIRECT, "state-1", "work", "")
    returned = fake_microsoft.authorize(flow["auth_uri"], USER)
    microsoft.redeem(dict(flow), returned)

    with pytest.raises(microsoft.SignInRefused) as refused:
        microsoft.redeem(dict(flow), returned)

    assert refused.value.reason == microsoft.EXPIRED


def test_an_answer_of_another_sign_in_is_an_expired_sign_in_and_asks_microsoft_nothing(fake_microsoft):
    flow = microsoft.begin(REDIRECT, "state-1", "work", "")
    other = microsoft.begin(REDIRECT, "state-2", "work", "")
    returned = fake_microsoft.authorize(other["auth_uri"], USER)
    before = len(fake_microsoft.requests)

    with pytest.raises(microsoft.SignInRefused) as refused:
        microsoft.redeem(flow, returned)

    assert refused.value.reason == microsoft.EXPIRED
    assert len(fake_microsoft.requests) == before


@pytest.mark.parametrize(
    ("error", "description", "reason"),
    [
        ("access_denied", "AADSTS65004: User declined to consent to access the app.", microsoft.DENIED),
        ("consent_required", "AADSTS65001: The user or administrator has not consented.", microsoft.ADMIN_APPROVAL),
        ("access_denied", "AADSTS90094: The grant requires admin permission.", microsoft.ADMIN_APPROVAL),
        ("access_denied", "AADSTS90099: The application has not been authorized in the tenant.", microsoft.ADMIN_APPROVAL),
        ("invalid_client", "AADSTS650056: Misconfigured application.", microsoft.ADMIN_APPROVAL),
    ],
)
def test_what_microsofts_page_refused_says_why(fake_microsoft, error, description, reason):
    flow = microsoft.begin(REDIRECT, "state-1", "work", "")

    with pytest.raises(microsoft.SignInRefused) as refused:
        microsoft.redeem(flow, {"error": error, "error_description": description, "state": "state-1"})

    assert refused.value.reason == reason
    assert fake_microsoft.requests == []


def test_another_refusal_of_microsofts_page_is_said_in_its_words(fake_microsoft):
    flow = microsoft.begin(REDIRECT, "state-1", "work", "")
    returned = {"error": "invalid_request", "error_description": "AADSTS50011: Reply URL mismatch.\r\nTrace", "state": "state-1"}

    with pytest.raises(mailserver.Refused) as refused:
        microsoft.redeem(flow, returned)

    assert refused.value.message == "AADSTS50011: Reply URL mismatch."


def test_erploras_application_refused_at_the_code_is_the_platforms_fault_and_logged(fake_microsoft, settings, caplog):
    flow = microsoft.begin(REDIRECT, "state-1", "work", "")
    returned = fake_microsoft.authorize(flow["auth_uri"], USER)
    settings.MICROSOFT_CLIENT_SECRET = "an-expired-secret"

    with caplog.at_level(logging.ERROR, logger=microsoft.__name__), pytest.raises(microsoft.ApplicationRefused):
        microsoft.redeem(flow, returned)

    assert "AADSTS7000215" in caplog.text
    assert returned["code"] not in caplog.text


@pytest.mark.parametrize(
    "answer",
    [token_error("temporarily_unavailable", "AADSTS90033: A transient error."), httpx.ConnectTimeout("timed out")],
)
def test_microsoft_silent_at_the_code_is_a_server_that_does_not_answer(fake_microsoft, answer):
    flow = microsoft.begin(REDIRECT, "state-1", "work", "")
    returned = fake_microsoft.authorize(flow["auth_uri"], USER)
    fake_microsoft.answer_code(answer)

    with pytest.raises(mailserver.Unreachable):
        microsoft.redeem(flow, returned)


def test_without_erploras_application_no_sign_in_starts(fake_microsoft, settings, caplog):
    settings.MICROSOFT_CLIENT_ID = ""

    with caplog.at_level(logging.ERROR, logger=microsoft.__name__), pytest.raises(microsoft.ApplicationRefused):
        microsoft.begin(REDIRECT, "state-1", "work", "")

    assert fake_microsoft.discoveries == 0


def test_the_administrators_approval_is_asked_for_a_work_accounts_permissions_and_comes_back_to_the_platform(
    fake_microsoft,
):
    url = microsoft.admin_consent_url(REDIRECT)

    parts = urlsplit(url)
    query = {key: values[0] for key, values in parse_qs(parts.query).items()}
    assert f"{parts.scheme}://{parts.netloc}{parts.path}" == (
        "https://login.microsoftonline.com/organizations/v2.0/adminconsent"
    )
    assert (query["client_id"], query["redirect_uri"]) == (CLIENT_ID, REDIRECT)
    assert "https://graph.microsoft.com/Mail.Send.Shared" in query["scope"].split()
    assert "state" not in query
