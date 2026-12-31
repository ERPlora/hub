"""The agent declares its module metadata, its permissions, what each role gets and its operations; it stays out of the
store, with no screen yet."""

from django.apps import apps
from live.meta import Category, LiveAppConfig, module_configs, permissions_for_role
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


def test_it_is_out_of_the_store_and_the_templates_while_it_has_no_screen():
    config = agent()
    assert config.listed is False
    assert config.verticals == []
    assert config.navigation == []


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
    }
