"""The agent declares its module metadata, its screen, its help, its permissions, what each role gets and its
operations."""

from django.apps import apps
from django.utils import translation
from live.meta import Category, Help, LiveAppConfig, module_configs, permissions_for_role
from live.operations import registry

VIEW, MANAGE = "agent.view", "agent.manage"


def agent():
    return apps.get_app_config("agent")


def test_it_is_a_module_that_requires_no_app():
    config = agent()
    assert isinstance(config, LiveAppConfig)
    assert (config.name, config.label, config.kind) == ("apps.agent", "agent", "app")
    assert config in module_configs()
    assert config.requires == []
    assert config.category is Category.ORGANIZATION
    assert config.premium is False
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)


def test_its_summary_says_it_works_on_its_own_apart_from_the_assistant_in_the_apps_assigned_to_it():
    """The Apps screen shows it, and the assistant of the browser reads it beside the app's id to tell the agent from
    itself: «does what you automated» sent it to create automations when asked to put the agent to work."""
    summaries = {}
    for language in ("en", "es"):
        with translation.override(language):
            summaries[language] = str(agent().summary)
    assert summaries == {
        "en": "It works on its own, apart from the assistant, in the apps you assign it to, such as WhatsApp and Automations.",
        "es": "Trabaja solo, aparte del asistente, en las apps que le asignas, como WhatsApp y Automatizaciones.",
    }


def test_it_is_in_the_store_with_its_help_and_in_no_template():
    config = agent()
    assert config.listed is True
    assert config.help == Help()
    assert config.verticals == []


def test_its_one_screen_opens_to_whoever_may_see_the_agent():
    config = agent()
    assert [(nav.id, nav.path, nav.permission) for nav in config.navigation] == [("agent", "/agent", VIEW)]
    assert config.navigation[0].icon == config.icon


def test_only_the_owner_and_an_administrator_decide_where_it_works():
    config = agent()
    assert set(config.permissions) == {VIEW, MANAGE}
    assert {role: permissions_for_role([config], role) for role in config.role_permissions} == {
        "hub_owner": {VIEW, MANAGE},
        "hub_admin": {VIEW, MANAGE},
    }


def test_the_operations_of_the_app():
    assert {name: (op.kind, op.permission) for name, op in registry.items() if name.startswith("agent.")} == {
        "agent.assignment.list": ("query", VIEW),
        "agent.assignment.assign": ("command", MANAGE),
        "agent.assignment.unassign": ("command", MANAGE),
        "agent.prohibition.list": ("query", VIEW),
        "agent.plan.get": ("query", VIEW),
        "agent.usage.get": ("query", VIEW),
        "agent.settings.get": ("query", VIEW),
        "agent.settings.update": ("command", MANAGE),
    }
