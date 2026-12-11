"""The access tokens of a Microsoft mailbox (``microsoft``): taken from the grant its sign-in left while they last,
renewed with its refresh token (and the grant renewed with it), and what Microsoft's refusals mean: a grant no longer
valid is a refused password (the account waits to be signed in again), ERPlora's own application refused or Microsoft
silent is a server that does not answer. Against the fake Microsoft of ``fake_microsoft``."""

import json
import logging

import httpx
import pytest

from apps.email_inbox import mailserver, microsoft
from apps.email_inbox.tests.fake_microsoft import fake_microsoft, token_error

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
