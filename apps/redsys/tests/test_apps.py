"""Redsys declares its module metadata, its permissions and what each role gets, and its operations."""

import inspect

from django.apps import apps
from live.meta import Category, LiveAppConfig, module_configs, permissions_for_role
from live.operations import registry

from apps.redsys import models

#: What nobody's role names: Online orders adds the first to its page's visitor, the second comes with Redsys's notice.
NOBODYS = {"redsys.pay", "redsys.notify"}
VIEW, CHANGE, SETTINGS = "redsys.view_payment", "redsys.change_payment", "redsys.manage_settings"


def redsys():
    return apps.get_app_config("redsys")


def test_redsys_is_a_sales_module_that_requires_sales_and_comes_in_no_template():
    config = redsys()
    assert isinstance(config, LiveAppConfig)
    assert (config.name, config.label, config.kind) == ("apps.redsys", "redsys", "app")
    assert config in module_configs()
    assert config.requires == ["sale"]
    assert config.category is Category.SALES
    assert config.verticals == []
    assert config.premium is False
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)


def test_it_is_out_of_the_store_without_screens_nor_notices_while_it_is_being_built():
    config = redsys()
    assert config.listed is False
    assert config.navigation == [] and config.bell == []
    assert not hasattr(config, "public_notifications") and not hasattr(config, "public_pages")


def test_its_permissions_and_what_each_role_gets():
    config = redsys()
    assert set(config.permissions) == {VIEW, CHANGE, SETTINGS, *NOBODYS}
    assert {role: permissions_for_role([config], role) for role in config.role_permissions} == {
        "hub_owner": {VIEW, CHANGE, SETTINGS},
        "hub_admin": {VIEW, CHANGE, SETTINGS},
        "hub_manager": {VIEW, CHANGE},
        "hub_employee": {VIEW},
    }


def test_its_operations_who_may_run_them_and_which_an_api_key_reaches():
    declared = {name: (op.kind, op.permission, op.expose_api) for name, op in registry.items() if op.app_label == "redsys"}
    assert declared == {
        "redsys.settings.get": ("query", SETTINGS, True),
        "redsys.settings.update": ("command", SETTINGS, True),
        "redsys.settings.set_key": ("command", SETTINGS, False),
    }


def test_every_model_of_its_own_says_why_it_stays_out_of_an_export():
    own = {name for name, value in inspect.getmembers(models, inspect.isclass) if value.__module__ == models.__name__}
    assert redsys().blueprint_stays == {
        "Settings": "outside",
        "Payment": "history",
        "Refund": "history",
        "OrderCounter": "internal",
    }
    assert {model.__name__ for model in redsys().get_models()} == set(redsys().blueprint_stays) <= own
