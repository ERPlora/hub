"""The businesses that also have the assistant that works from the browser."""

from config.tests.settings_env import PRODUCTION_ENV


def test_the_assistant_of_the_browser_is_off_unless_the_environment_names_its_businesses(load_settings):
    assert load_settings(**PRODUCTION_ENV)["ASSISTANT_BROWSER_HUBS"] == []
    named = load_settings(**PRODUCTION_ENV, ASSISTANT_BROWSER_HUBS="bar-ana, salon")["ASSISTANT_BROWSER_HUBS"]
    assert named == ["bar-ana", "salon"]
