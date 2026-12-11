"""The keys that seal what a business keeps: the automations' secrets, its own fiscal certificate and the key it signs
its Redsys payments with."""

from config.tests.settings_env import PRODUCTION_ENV


def test_the_automations_secrets_key_comes_from_the_environment(load_settings):
    """The key that seals the secrets the automations use (FLOW-F26); without it the Hub starts and refuses,
    visibly, to keep or use a secret."""
    assert load_settings(**PRODUCTION_ENV)["FLOW_SECRETS_KEY"] == ""
    key = "Hh3cG0mN2r1n6Xl2X3oYgq1xk3s0b4b8XG0bN3J3yPQ="
    assert load_settings(**PRODUCTION_ENV, FLOW_SECRETS_KEY=key)["FLOW_SECRETS_KEY"] == key


def test_the_fiscal_certificate_key_comes_from_the_environment(load_settings):
    """The key that seals a business's own certificate in its hub database (VeriFactu); without it the Hub
    starts and refuses, visibly, to keep a certificate."""
    assert load_settings(**PRODUCTION_ENV)["FISCAL_CERTIFICATE_KEY"] == ""
    key = "Hh3cG0mN2r1n6Xl2X3oYgq1xk3s0b4b8XG0bN3J3yPQ="
    assert (
        load_settings(**PRODUCTION_ENV, FISCAL_CERTIFICATE_KEY=key)["FISCAL_CERTIFICATE_KEY"]
        == key
    )


def test_the_microsoft_sign_in_application_comes_from_the_environment(load_settings):
    """ERPlora's application at Microsoft, with which the email inbox reads and sends a Microsoft mailbox through
    Graph; without it no such mailbox can be reached, and Microsoft's addresses are fixed."""
    loaded = load_settings(**PRODUCTION_ENV)
    assert (loaded["MICROSOFT_CLIENT_ID"], loaded["MICROSOFT_CLIENT_SECRET"]) == ("", "")
    loaded = load_settings(**PRODUCTION_ENV, MICROSOFT_CLIENT_ID="app-id", MICROSOFT_CLIENT_SECRET="app-secret")
    assert (loaded["MICROSOFT_CLIENT_ID"], loaded["MICROSOFT_CLIENT_SECRET"]) == ("app-id", "app-secret")
    assert loaded["MICROSOFT_AUTHORITY"] == "https://login.microsoftonline.com/common"
    assert loaded["MICROSOFT_GRAPH_URL"] == "https://graph.microsoft.com/v1.0"


def test_the_redsys_credentials_key_comes_from_the_environment(load_settings):
    """The key that seals the one a business signs its payments with (Redsys); without it the Hub starts and refuses,
    visibly, to keep one."""
    assert load_settings(**PRODUCTION_ENV)["REDSYS_CREDENTIALS_KEY"] == ""
    key = "Hh3cG0mN2r1n6Xl2X3oYgq1xk3s0b4b8XG0bN3J3yPQ="
    assert load_settings(**PRODUCTION_ENV, REDSYS_CREDENTIALS_KEY=key)["REDSYS_CREDENTIALS_KEY"] == key
