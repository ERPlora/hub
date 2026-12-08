"""The pieces an app puts on the toolbar of every list's table (``LiveAppConfig.table_tools``), as it puts its panels on
the Home: each a component of the app's own, with the permission whoever sees it needs. The shell gets them all with
their app, and mounts those of the apps on for whoever holds their permission."""

from pathlib import Path

from django.conf import settings

from base import table_tools
from base.table_tools import TableTool


def test_reports_puts_analyze_on_every_list_for_whoever_may_ask_for_reports():
    assert {"app": "reports", "component": "AnalyzeButton", "permission": "reports.manage"} in table_tools.declared()


def test_every_piece_is_a_component_of_its_app():
    for tool in table_tools.declared():
        component = Path(settings.BASE_DIR, "apps", tool["app"], "frontend", "components", f"{tool['component']}.vue")
        assert component.is_file(), tool


def test_a_piece_without_a_permission_is_for_everyone_who_sees_the_list():
    assert TableTool(component="Piece").permission is None
