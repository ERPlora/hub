"""The sealed passwords of the connected accounts: what is kept is never the password, only this server's key opens it
(the one the Hub's other kept secrets use, FLOW_SECRETS_KEY), and without a usable key the Hub refuses to keep one,
saying why."""

import pytest
from django.utils import translation

from apps.email_inbox import credentials
from base import sealing
from apps.email_inbox.tests.conftest import TEST_CREDENTIALS_KEY

OTHER_KEY = "Zm9yLXRlc3RzLW9ubHktbm90LWEtcmVhbC1rZXktISE="


def test_a_sealed_password_opens_back_with_the_same_key():
    token = credentials.seal("app-password")
    assert "app-password" not in token
    assert credentials.unseal(token) == "app-password"


def test_the_password_is_sealed_with_the_key_of_the_hubs_kept_secrets(settings):
    settings.FLOW_SECRETS_KEY = OTHER_KEY
    token = credentials.seal("app-password")
    assert sealing.open_value(token, key_name="FLOW_SECRETS_KEY") == "app-password"


@pytest.mark.parametrize("key", ["", "   ", "not-a-fernet-key"])
def test_without_a_usable_key_nothing_is_sealed_and_the_reason_shows(settings, key):
    settings.FLOW_SECRETS_KEY = key
    with pytest.raises(credentials.CredentialsUnavailable) as refused:
        credentials.seal("app-password")
    assert (refused.value.code, refused.value.status) == ("email_inbox.credentials_unavailable", 503)
    assert refused.value.message == "Email accounts cannot be connected right now."


def test_the_reason_in_spanish(settings):
    settings.FLOW_SECRETS_KEY = ""
    with translation.override("es"), pytest.raises(credentials.CredentialsUnavailable) as refused:
        credentials.seal("app-password")
    assert refused.value.message == "No se pueden conectar cuentas de correo en este momento."


def test_a_password_sealed_with_another_key_does_not_open(settings):
    settings.FLOW_SECRETS_KEY = OTHER_KEY
    token = credentials.seal("app-password")
    settings.FLOW_SECRETS_KEY = TEST_CREDENTIALS_KEY
    with pytest.raises(credentials.CredentialsUnavailable):
        credentials.unseal(token)
