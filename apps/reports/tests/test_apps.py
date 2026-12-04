"""Reports declares its module metadata, its permissions and what each role gets; it stays out of the store, with no
model, operation or screen yet."""

from django.apps import apps
from live.meta import Category, LiveAppConfig, module_configs, permissions_for_role
from live.operations import registry

VIEW, CHANGE = "reports.view_report", "reports.change_report"


def reports():
    return apps.get_app_config("reports")


def test_reports_is_a_module_that_requires_no_app_and_comes_in_no_template():
    config = reports()
    assert isinstance(config, LiveAppConfig)
    assert (config.name, config.label, config.kind) == ("apps.reports", "reports", "app")
    assert config in module_configs()
    assert config.requires == []
    assert config.category is Category.ORGANIZATION
    assert config.icon == "ion:bar-chart-outline"
    assert config.verticals == []
    assert config.premium is False
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)


def test_it_is_out_of_the_store_without_screens_nor_notices_while_it_is_being_built():
    config = reports()
    assert config.listed is False
    assert config.navigation == [] and config.bell == [] and config.widgets == []


def test_its_permissions_and_what_each_role_gets():
    config = reports()
    assert set(config.permissions) == {VIEW, CHANGE}
    assert {role: permissions_for_role([config], role) for role in config.role_permissions} == {
        "hub_owner": {VIEW, CHANGE},
        "hub_admin": {VIEW, CHANGE},
        "hub_manager": {VIEW, CHANGE},
        "hub_employee": set(),
    }


def test_it_has_no_model_nor_operation_yet():
    assert list(reports().get_models()) == []
    assert [name for name in registry if name.startswith("reports.")] == []
