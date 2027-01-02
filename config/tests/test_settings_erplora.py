"""The businesses that have the assistant, the one that works from the browser."""

from config.tests.settings_env import PRODUCTION_ENV


def test_the_assistant_of_the_browser_is_off_unless_the_environment_names_its_businesses(load_settings):
    assert load_settings(**PRODUCTION_ENV)["ASSISTANT_BROWSER_HUBS"] == []
    named = load_settings(**PRODUCTION_ENV, ASSISTANT_BROWSER_HUBS="bar-ana, salon")["ASSISTANT_BROWSER_HUBS"]
    assert named == ["bar-ana", "salon"]


def test_an_asterisk_names_every_business(load_settings):
    assert load_settings(**PRODUCTION_ENV, ASSISTANT_BROWSER_HUBS="*")["ASSISTANT_BROWSER_HUBS"] == ["*"]
