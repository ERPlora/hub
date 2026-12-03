"""The sealed passwords of the connected accounts: what is kept is never the password, only this server's key opens it,
and without a usable key the Hub refuses to keep one, saying why."""

import pytest
from django.utils import translation

from apps.email_inbox import credentials
from apps.email_inbox.tests.conftest import TEST_CREDENTIALS_KEY

OTHER_KEY = "Zm9yLXRlc3RzLW9ubHktbm90LWEtcmVhbC1rZXktISE="


def test_a_sealed_password_opens_back_with_the_same_key():
    token = credentials.seal("app-password")
    assert "app-password" not in token
    assert credentials.unseal(token) == "app-password"


@pytest.mark.parametrize("key", ["", "   ", "not-a-fernet-key"])
def test_without_a_usable_key_nothing_is_sealed_and_the_reason_shows(settings, key):
    settings.EMAIL_INBOX_CREDENTIALS_KEY = key
    with pytest.raises(credentials.CredentialsUnavailable) as refused:
        credentials.seal("app-password")
    assert (refused.value.code, refused.value.status) == ("email_inbox.credentials_unavailable", 503)
    assert refused.value.message == "Email accounts cannot be connected right now."


def test_the_reason_in_spanish(settings):
    settings.EMAIL_INBOX_CREDENTIALS_KEY = ""
    with translation.override("es"), pytest.raises(credentials.CredentialsUnavailable) as refused:
        credentials.seal("app-password")
    assert refused.value.message == "No se pueden conectar cuentas de correo en este momento."


def test_a_password_sealed_with_another_key_does_not_open(settings):
    settings.EMAIL_INBOX_CREDENTIALS_KEY = OTHER_KEY
    token = credentials.seal("app-password")
    settings.EMAIL_INBOX_CREDENTIALS_KEY = TEST_CREDENTIALS_KEY
    with pytest.raises(credentials.CredentialsUnavailable):
        credentials.unseal(token)
