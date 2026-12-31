"""The businesses that also have the assistant that works from the browser, and whether its chat runs on the server."""

from config.tests.settings_env import PRODUCTION_ENV


def test_the_assistant_of_the_browser_is_off_unless_the_environment_names_its_businesses(load_settings):
    assert load_settings(**PRODUCTION_ENV)["ASSISTANT_BROWSER_HUBS"] == []
    named = load_settings(**PRODUCTION_ENV, ASSISTANT_BROWSER_HUBS="bar-ana, salon")["ASSISTANT_BROWSER_HUBS"]
    assert named == ["bar-ana", "salon"]


def test_an_asterisk_names_every_business(load_settings):
    assert load_settings(**PRODUCTION_ENV, ASSISTANT_BROWSER_HUBS="*")["ASSISTANT_BROWSER_HUBS"] == ["*"]


def test_the_assistant_of_the_browser_reads_the_catalogue_only_where_the_environment_says_so(load_settings):
    assert load_settings(**PRODUCTION_ENV)["ASSISTANT_CATALOG_HUBS"] == []
    named = load_settings(**PRODUCTION_ENV, ASSISTANT_CATALOG_HUBS="bar-ana, salon")["ASSISTANT_CATALOG_HUBS"]
    assert named == ["bar-ana", "salon"]


def test_the_chat_of_the_assistant_runs_on_the_server_unless_the_environment_turns_it_off(load_settings):
    assert load_settings(**PRODUCTION_ENV)["ASSISTANT_SERVER_CHAT_ENABLED"] is True
    assert load_settings(**PRODUCTION_ENV, ASSISTANT_SERVER_CHAT_ENABLED="false")["ASSISTANT_SERVER_CHAT_ENABLED"] is False
