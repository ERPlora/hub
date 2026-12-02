"""The attendance app declares its module metadata, its menu entries, its permissions, what each role
gets, its scheduled task and the assistant's contract of every operation (``ai`` and described input
fields)."""

import pytest
from django.apps import apps
from django.conf import settings
from django.utils import translation
from live.live_registry import live_registry
from live.meta import Category, LiveAppConfig, Nav, Widget, module_configs, permissions_for_role
from live.operations import INTERNAL, registry

from apps.attendance import events as E
from apps.attendance import queries, services  # noqa: F401  (importing them registers the operations)
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos
from base.tests.shell_icons import shell_icon_registry

# Clocking someone else in or out (ATTENDANCE-F12) is a permission of its own.
PERMISSIONS = [
    "attendance.clock",
    "attendance.view_all",
    "attendance.correct",
    "attendance.clock_others",
    "attendance.manage_settings",
]
QUERIES = {
    "attendance.record.current",
    "attendance.record.list",
    "attendance.record.detail",
    "attendance.record.export",
    "attendance.correction.list",
    "attendance.presence.list",
    "attendance.presence.count",
    "attendance.person.list",
    "attendance.person.detail",
    "attendance.settings.get",
}
COMMANDS = {
    "attendance.record.clock_in",
    "attendance.record.clock_out",
    "attendance.break.start",
    "attendance.break.end",
    "attendance.record.correct",
    "attendance.settings.update",
    "attendance.record.review_stale",
    "attendance.record.close_for_terminated",
}
#: The read that only checks whom a clocking or a break is for before its card: no tool, no route (hub#2297).
CARD_ONLY = {"attendance.person.check"}
#: The read that tells the scheduler when the review of forgotten days has work: only the platform runs it.
SYSTEM = {"attendance.record.next_review"}
#: The writes that check the person they name with it before their card.
CHECKED = {"attendance.record.clock_in", "attendance.record.clock_out", "attendance.break.start", "attendance.break.end"}


def attendance():
    return apps.get_app_config("attendance")


def test_attendance_is_an_installed_live_app_that_requires_staff():
    config = attendance()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.attendance"
    assert config.label == "attendance"
    assert "apps.attendance" in settings.INSTALLED_APPS
    # A working day belongs to a staff record (WORKBOOK «A qué reacciona y lo que necesita»).
    assert config.requires == ["staff"]


def test_attendance_is_a_free_module_of_the_people_group():
    config = attendance()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.PEOPLE
    assert config.premium is False
    # Its own icon, the fingerprint of time clocks on the market, registered in the shell;
    # `ion:time-outline` is the Schedules app's on the apps page.
    assert config.icon == "ion:finger-print-outline"
    assert all(
        other.icon != config.icon for other in module_configs() if other is not config
    )


def test_attendance_is_in_the_store_and_in_both_verticals():
    # Every business with employees must keep the working-day record (art. 34.9 ET).
    config = attendance()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == ["hair_salon", "restaurant"]
    assert config.listed is True


def test_permissions():
    assert list(attendance().permissions) == PERMISSIONS


def test_roles():
    config = attendance()
    everything = set(PERMISSIONS)
    assert permissions_for_role([config], "hub_owner") == everything
    assert permissions_for_role([config], "hub_admin") == everything
    assert permissions_for_role([config], "hub_manager") == everything
    # The employee clocks, sees their own days and history, reads the settings and exports their own.
    assert permissions_for_role([config], "hub_employee") == {"attendance.clock"}


def test_navigation_is_three_entries_with_iconify_icons():
    # «Clock in» and «Records», which everyone who clocks opens, and «Settings», which whoever may save them opens.
    entries = attendance().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [(entry.id, str(entry.label), entry.icon, entry.path, entry.permission) for entry in entries] == [
        ("clock", "Clock in", "ion:time-outline", "/attendance/clock", "attendance.clock"),
        ("records", "Records", "ion:list-outline", "/attendance/records", "attendance.clock"),
        ("settings", "Settings", "ion:settings-outline", "/attendance/settings", "attendance.manage_settings"),
    ]


def test_the_review_of_forgotten_days_is_a_scheduled_task_on_demand():
    # ATTENDANCE-F05: at a quarter of an hour (UTC), only once a day is forgotten, collapsing missed runs.
    assert attendance().scheduled_tasks == [
        {
            "name": "review_stale",
            "operation": "attendance.record.review_stale",
            "cron": "*/15 * * * *",
            "catch_up": "collapse",
            "pending": "attendance.record.next_review",
        }
    ]


def test_what_tells_the_scheduler_when_it_has_work_is_the_platform_s_only():
    for name in SYSTEM:
        op = registry[name]
        assert op.permission == "attendance.system", name
        assert op.permission not in attendance().permissions, name
        assert op.ai_spec() is INTERNAL and op.expose_api is False, name


def test_the_operations_are_the_workbooks():
    ops = {name: op for name, op in registry.items() if name.startswith("attendance.")}
    assert {name for name, op in ops.items() if op.kind == "query"} == QUERIES | CARD_ONLY | SYSTEM
    assert {name for name, op in ops.items() if op.kind == "command"} == COMMANDS


def test_every_operation_is_described_for_the_assistant():
    # The assistant uses the app by voice and text with the user's own session: it sees every
    # operation, a write says how risky it is, and correcting a working day is high risk.
    ops = {name: op for name, op in registry.items() if name.startswith("attendance.")}
    for name, op in ops.items():
        if name in CARD_ONLY:
            assert op.ai is INTERNAL and op.expose_api is False, name
            continue
        assert isinstance(op.ai, dict) and str(op.ai.get("description", "")).strip(), (
            name
        )
        assert op.ai.get("check") == ("attendance.person.check" if name in CHECKED else None), name
        if op.kind == "command":
            assert op.ai.get("risk") in {"normal", "high"}, name
        else:
            assert "risk" not in op.ai or op.ai["risk"] == "high", name
    assert ops["attendance.record.correct"].ai["risk"] == "high"


def test_every_input_field_is_described():
    ops = {name: op for name, op in registry.items() if name.startswith("attendance.")}
    for name, op in ops.items():
        for field_name, field in op.input.model_fields.items():
            assert (field.description or "").strip(), f"{name}.{field_name}"


# The Home's panel: one KPI, on the count of «Clocked in now» (ATTENDANCE-F11).


def test_the_homes_panel_is_clocked_in_now():
    """«Clocked in now» on by default, to whoever sees the whole team, in every business."""
    panels = attendance().widgets
    assert all(isinstance(panel, Widget) for panel in panels)
    assert [
        (
            panel.key,
            panel.kind,
            panel.component,
            panel.operation,
            panel.size,
            panel.default,
            panel.permission,
            dict(panel.params),
            dict(panel.map),
            dict(panel.options),
        )
        for panel in panels
    ] == [
        (
            "clocked_in_now",
            "kpi",
            None,
            "attendance.presence.count",
            "sm",
            True,
            "attendance.view_all",
            {},
            {"value": "count"},
            {"format": "number"},
        ),
    ]
    assert all(not panel.verticals and not panel.category for panel in panels)


def test_the_panel_maps_a_field_its_query_gives_and_takes_its_params():
    """A map that names no field of the query leaves the panel blank without an error."""
    for panel in attendance().widgets:
        output = registry[panel.operation].output.model_fields
        assert set(panel.map.values()) <= set(output), panel.key
        registry[panel.operation].input.model_validate(dict(panel.params))


def test_a_kpi_says_its_name_once():
    # A KPI with options.label and an icon painted its header twice.
    for panel in attendance().widgets:
        assert not {"label", "icon"} & set(panel.options), panel.key


def test_the_panel_is_titled_in_english_and_in_spanish():
    with translation.override("en"):
        assert [str(panel.title) for panel in attendance().widgets] == ["Clocked in now"]
    with translation.override("es"):
        assert [str(panel.title) for panel in attendance().widgets] == ["Fichados ahora"]


def test_the_panel_is_refreshed_by_the_events_that_re_run_its_query():
    """The events attendance emits (`attendance.record.clocked_in`…), never the legacy names
    (`attendance.clocked_in`, `attendance.clocked_out`), as «Clocked in now» in Records follows them."""
    (panel,) = attendance().widgets
    assert list(panel.refresh_on) == [*E.PRESENCE, E.MEMBER_UPDATED, E.MEMBER_TERMINATED]
    assert live_registry.is_subscribable(panel.operation)
    assert set(panel.refresh_on) == set(live_registry.subscribable[panel.operation])
    assert set(panel.refresh_on) == set(live_registry.subscribable["attendance.presence.list"])


def test_the_panels_icon_is_registered_in_the_shell():
    icons = [panel.icon for panel in attendance().widgets]
    assert icons == ["ion:time-outline"]
    shell = shell_icon_registry()
    for icon in icons:
        assert f"'{icon.removeprefix('ion:')}':" in shell, icon


def test_attendance_has_no_setup_steps_nor_bell_counters():
    assert attendance().setup == []
    assert attendance().bell == []


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert attendance().help.videos == {"es": "uOXeTh1ZSSE", "en": "bJRtG4HzBgM"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("ATTENDANCE-F01",), "d0mJ-eWWSs4", "r7rMT_CeHdI"),
    (("ATTENDANCE-F02",), "-r7iRA_l84E", "NqHXQAtrRXs"),
    (("ATTENDANCE-F06",), "7Iw3EckX5sk", "vO7WaXRXYLI"),
    (("ATTENDANCE-F10", "ATTENDANCE-F07"), "2AIG_S251qE", "ISb1OnHEnUA"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("attendance", language) == help_videos.by_task(TASK_VIDEOS, language)
