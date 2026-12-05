"""Reports declares its module metadata, its permissions and what each role gets."""

from django.apps import apps
from django.conf import settings
from live.live_registry import live_registry
from live.meta import Category, LiveAppConfig, module_configs, permissions_for_role

from apps.reports import events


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


def test_each_block_put_on_the_home_is_a_panel_of_its_own_that_reports_draws_and_opens():
    config = reports()
    [panel] = config.widgets
    assert (panel.key, panel.component, panel.framed, panel.permission, panel.default) == (
        "block",
        "BlockPanel",
        False,
        "reports.view",
        False,
    )
    assert config.widget_rows == {"block": "reports.block.pinned"}
    # The Home's list of panels is read again when a block goes on or off it, or its report is renamed or deleted.
    expected = {events.BLOCK_UPDATED, events.BLOCK_DELETED, events.REPORT_UPDATED, events.REPORT_DELETED}
    assert set(panel.refresh_on) == expected
    assert expected <= set(live_registry.subscribable["base.widget.list"])
