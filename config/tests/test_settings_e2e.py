"""The settings of the browser tests' Hub (config/settings_e2e.py, tests/e2e/README.md): the Hub's own, with this
machine's address let through for the fake mail servers. The Hub's own settings let no address through: the setting is
never read from the environment."""

import importlib


def test_the_browser_tests_hub_reaches_the_fake_mail_servers_on_this_machine():
    e2e = importlib.import_module("config.settings_e2e")
    hub = importlib.import_module("config.settings")
    assert e2e.EMAIL_INBOX_TRUSTED_ADDRESSES == ["127.0.0.1", "::1"]
    assert (e2e.INSTALLED_APPS, e2e.DATABASES) == (hub.INSTALLED_APPS, hub.DATABASES)


def test_the_hub_lets_no_address_inside_through():
    hub = importlib.import_module("config.settings")
    assert not hasattr(hub, "EMAIL_INBOX_TRUSTED_ADDRESSES")
    assert not hasattr(hub, "FLOW_HTTP_TRUSTED_ADDRESSES")
