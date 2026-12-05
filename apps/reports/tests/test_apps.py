"""Reports declares its module metadata, its permissions and what each role gets."""

from django.apps import apps
from django.conf import settings
from live.meta import Category, LiveAppConfig, module_configs, permissions_for_role


def reports():
    return apps.get_app_config("reports")


def test_reports_is_a_module_with_no_requires():
    config = reports()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.reports"
    assert config.kind == "app"
    assert config in module_configs()
    # It reads the data of whichever apps the business has on, by their operations' names.
    assert config.requires == []


def test_reports_is_a_free_module_of_the_organization_group_with_its_icon():
    config = reports()
    assert config.category is Category.ORGANIZATION
    assert config.premium is False
    assert config.icon == "ion:bar-chart-outline"


def test_the_store_texts_and_its_screen_are_listed():
    config = reports()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == []
    assert config.listed is True
    [entry] = config.navigation
    assert (entry.id, entry.path, entry.icon, entry.permission) == (
        "reports",
        "/reports/reports",
        "ion:trending-up-outline",
        "reports.view",
    )


def test_permissions_and_roles():
    config = reports()
    assert list(config.permissions) == ["reports.view", "reports.manage"]
    both = {"reports.view", "reports.manage"}
    for role in ("hub_owner", "hub_admin", "hub_manager"):
        assert permissions_for_role([config], role) == both, role
    assert permissions_for_role([config], "hub_employee") == set()


def test_reports_is_installed_and_its_tools_say_what_a_person_asks():
    assert "apps.reports" in settings.INSTALLED_APPS
    assert "reports" in settings.LIVE_ASSISTANT_ASKS_REQUIRED
