"""The table app declares its module metadata, its menu, its permissions, what each role gets and its hook of the
Home."""

import pytest
from django.apps import apps
from django.utils import translation
from live.live_registry import live_registry
from live.meta import Category, LiveAppConfig, Nav, SetupCheck, SetupStep, module_configs
from live.operations import registry

from apps.table import events as E
from base import home
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos
from base.tests.roles import grants_by_role
from base.tests.shell_icons import shell_icon_registry

PERMISSIONS = [
    "table.view_zone",
    "table.add_zone",
    "table.change_zone",
    "table.delete_zone",
    "table.view_table",
    "table.add_table",
    "table.change_table",
    "table.delete_table",
    "table.view_session",
    "table.add_session",
    "table.change_session",
    "table.transfer_session",
    "table.delete_session",
    "table.view_settings",
    "table.manage_settings",
]
#: Deleting zones, tables and checks and the room settings are the owner's and the admin's.
ADMIN_ONLY = {
    "table.delete_zone",
    "table.delete_table",
    "table.delete_session",
    "table.manage_settings",
}
#: The waiter (an employee, cashier or not): sees the room and serves it, never draws it.
EMPLOYEE = {
    "table.view_zone",
    "table.view_table",
    "table.view_session",
    "table.add_session",
    "table.change_session",
    "table.transfer_session",
    "table.view_settings",
}


def table():
    return apps.get_app_config("table")


def test_table_is_a_live_app():
    config = table()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.table"
    assert config.label == "table"


def test_table_is_a_free_module_of_the_restaurant_group_with_a_registered_icon():
    config = table()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.RESTAURANT
    assert config.premium is False
    # Registered in the shell (ION_ICONS); `map-outline` waits in UI-REQUESTS.md.
    assert config.icon == "ion:grid-outline"
    assert str(config.verbose_name) == "Tables"


def test_table_requires_sale_and_customer():
    # The check of every table is an open check of Sales; its customer is Customers' link.
    assert table().requires == ["sale", "customer"]


def test_table_is_in_the_store_and_in_the_restaurant_template():
    config = table()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == ["restaurant"]
    assert config.listed is True


def test_permissions_are_the_workbook_ones():
    assert list(table().permissions) == PERMISSIONS


def test_roles_are_the_four_customer_roles_with_the_hub_prefix():
    assert set(table().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
    }


def test_what_each_role_gets():
    everything = set(PERMISSIONS)
    assert grants_by_role(table()) == {
        "hub_owner": everything,
        "hub_admin": everything,
        "hub_manager": everything - ADMIN_ONLY,
        "hub_employee": EMPLOYEE,
        "hub_accountant": set(),
    }


def test_navigation_is_four_sections_and_the_settings_with_registered_icons():
    # Settings opens only to whoever may save them, and so does its tab of the pages.
    entries = table().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [(entry.id, str(entry.label), entry.icon, entry.path, entry.permission) for entry in entries] == [
        ("floor_plan", "Floor plan", "ion:apps-outline", "/table/floor-plan", "table.view_table"),
        ("zones", "Zones", "ion:layers-outline", "/table/zones", "table.change_zone"),
        ("tables", "Tables", "ion:grid-outline", "/table/tables", "table.change_table"),
        ("sessions", "Sessions", "ion:time-outline", "/table/sessions", "table.view_session"),
        ("settings", "Settings", "ion:settings-outline", "/table/settings", "table.manage_settings"),
    ]


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert table().help.videos == {"es": "pob-_X6VnrU", "en": "PNISQhrQfpk"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("TABLE-F01", "TABLE-F06"), "0S_fWROlNYc", "Wsv-T4bTWww"),
    (("TABLE-F02", "TABLE-F04"), "3UpXXiCV5Lk", "DiPULg6x8T4"),
    (("TABLE-F10",), "fSLSig0-6Mc", "TRR5KOsey3c"),
    (("TABLE-F14",), "8_NT_S0ktV0", "hPfiOSNmsOY"),
    (("TABLE-F15",), "IIHWAfbOURw", "cPI6TpSOsy8"),
    (("TABLE-F17",), "HC3CzPkPcwE", "ZZHgAWNVYQQ"),
    (("TABLE-F13", "TABLE-F24"), "Iv6CfDrQbK0", "cWUDiksv6q4"),
    (("TABLE-F05",), "PKkiMwdBFvY", "NZ1yF9NINs0"),
    (("TABLE-F03",), "efd8zwWGTfs", "-VJi4f3UU0Y"),
    (("TABLE-F22", "TABLE-F21"), "_9-HirJTuv4", "UNyeVlmuBXE"),
    (("TABLE-F11",), "c2M1wmqMj8I", "VhSCRqJJZUg"),
    (("TABLE-F28",), "5WUSBV_1p50", "RKBgX9jyB-k"),
    (("TABLE-F16",), "OX_GVfF3_XE", "6rX8ps1Zqwc"),
    (("TABLE-F32",), "W_dsK3zseSY", "LYCIOV9BH_c"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("table", language) == help_videos.by_task(TASK_VIDEOS, language)


#: Done at the table by the waiter with the party in front (``ai.in_person``): seating a party, taking the table
#: away from a check, seating it again, splitting it and bringing an open check to a table. Never granted to an
#: automation, and still of normal risk, so the assistant does them by voice without a confirmation card.
IN_PERSON = {
    "table.session.open",
    "table.session.park",
    "table.session.restore",
    "table.session.split",
    "table.session.link_order",
}

#: The reads that find what a write takes by the words a person said, by the names that write gives its data: no tool
#: and no route, only the card's and the check's (hub#3364); and where many checks sit at once, which Sales asks. A set:
#: a test that takes an app's operations out and puts them back leaves them in another order in the registry.
INTERNAL_READS = {
    "table.session.by_orders",
    "table.table.find",
    "table.session.destination",
    "table.session.merge_target",
    "table.zone.find",
    "table.table.new_zone",
    "table.session.customer",
}
#: The read that names the hold a release takes has a route, for the card of the assistant in the browser, and says
#: why it is no tool.
ROUTED_CARD_READ = "table.hold.find"
#: The writes that check what they take by the words said before their card (``ai={"check": …}``), with the reads that
#: find it as the write will: words several records fit, or none, draw no card and the model asks which one.
CHECKED = {
    **dict.fromkeys(("table.zone.update", "table.zone.delete"), "table.zone.get"),
    **dict.fromkeys(("table.table.create", "table.table.bulk_create"), "table.zone.find"),
    "table.table.update": ("table.table.get", "table.table.new_zone"),
    "table.table.delete": "table.table.get",
    **dict.fromkeys(
        (
            "table.session.close",
            "table.session.link_order",
            "table.session.park",
            "table.session.set_guests",
            "table.session.split",
        ),
        "table.session.get",
    ),
    "table.session.transfer": ("table.session.get", "table.session.destination"),
    "table.session.merge": ("table.session.get", "table.session.merge_target"),
    "table.session.open": ("table.table.find", "table.session.customer"),
    **dict.fromkeys(("table.session.restore", "table.hold.place"), "table.table.find"),
    "table.hold.release": "table.hold.find",
}


def test_what_is_done_at_the_table_is_in_person_and_of_normal_risk():
    from live.operations import get

    from live.assistant import risk

    for name in IN_PERSON:
        op = get(name)
        assert op.ai["in_person"] is True, name
        assert risk(op) == "normal", name


def test_every_operation_is_a_tool_of_the_assistant():
    # The assistant uses the app by voice and text with the user's own session: the operation's
    # permission is its only door. A command says its risk; a read has none. A tool says what a
    # person types to ask for it (table is in LIVE_ASSISTANT_ASKS_REQUIRED, hub#1081); the
    # platform's own writes and the read the scheduler asks (permission ``table.system``) are no tool and say none.
    # Where many checks sit at once is no tool either: Sales asks it to name a page of checks, and the model asks
    # by one check.
    from live.operations import INTERNAL, Hidden, registry

    from base.assistant.tools import is_tool

    operations = [op for name, op in registry.items() if name.startswith("table.")]
    assert len(operations) == 49
    assert {op.name for op in operations if op.ai is INTERNAL} == INTERNAL_READS
    assert registry[ROUTED_CARD_READ].ai == Hidden(reason="system")
    operations = [op for op in operations if op.ai is not INTERNAL and op.name != ROUTED_CARD_READ]
    assert sum(is_tool(op) for op in operations) == 34  # positive control: the platform's 7 are left out
    for op in operations:
        assert isinstance(op.ai, dict) and op.ai.get("description"), op.name
        expected = {"description", "risk"} if op.kind == "command" else {"description"}
        if op.name in IN_PERSON:
            expected = expected | {"in_person"}
        if is_tool(op):
            expected = expected | {"asks"}
        if op.name == "table.table.create":  # its card says a table without its number (base.assistant.card_order)
            expected = expected | {"summary"}
        if op.name in CHECKED:
            expected = expected | {"check"}
            assert op.ai["check"] == CHECKED[op.name], op.name
        assert set(op.ai) == expected, op.name
        assert op.ai.get("in_person", False) is (op.name in IN_PERSON), op.name
        if op.kind == "command":
            assert op.ai["risk"] in {"normal", "high"}, op.name


def test_the_delicate_writes_are_high_risk():
    from live.operations import get

    for name in (
        "table.session.close",
        "table.session.transfer",
        "table.session.merge",
        "table.session.delete",
        "table.table.delete",
        "table.zone.delete",
    ):
        assert get(name).ai["risk"] == "high", name


def test_every_input_field_says_what_it_is():
    # The assistant reads the JSON Schema of each input: a field without a description is a guess.
    from live.operations import registry

    for name, op in registry.items():
        if not name.startswith("table."):
            continue
        for field, info in op.input.model_fields.items():
            assert info.description, f"{name}: {field}"


def test_the_expired_holds_are_swept_as_the_system_at_most_every_hour_and_only_once_one_is_due():
    # TABLE-F29: the worker runs it on every hub, at the first hour its read says a hold's window ended; reading the
    # plan already ignores them.
    assert table().scheduled_tasks == [
        {
            "name": "expire_table_holds",
            "operation": "table.hold.expire",
            "cron": "0 * * * *",
            "catch_up": "collapse",
            "pending": "table.hold.next_expiry",
        }
    ]
    from live.operations import get

    assert get("table.hold.expire").permission == "table.system"


# The Home's step «Your tables», which reads the floor's status.


def test_the_homes_step_is_your_tables_done_once_one_table_is_in_use():
    """Recommended (`required: false`), done once one table is in use (not deleted, active: an occupied or blocked one
    still counts), for whoever adds tables, leading to the list of tables."""
    (step,) = table().setup
    assert isinstance(step, SetupStep)
    assert (
        step.key,
        step.operation,
        dict(step.params),
        list(step.configured_when),
        step.route,
        step.permission,
        step.icon,
        list(step.countries),
        step.order,
        step.required,
    ) == (
        "tables",
        "table.floor.status",
        {},
        [SetupCheck(field="usable_tables", truthy=True)],
        "/table/tables",
        "table.add_table",
        "ion:grid-outline",
        [],
        100,
        False,
    )
    assert "usable_tables" in registry[step.operation].output.model_fields
    assert home.setup_steps.level_of(f"table.{step.key}", step.required) == home.setup_steps.LEVEL_RECOMMENDED


def test_the_step_says_the_old_words_in_the_language_of_whoever_reads_it():
    (step,) = table().setup
    with translation.override("en"):
        english = (str(step.title), str(step.description))
    with translation.override("es"):
        spanish = (str(step.title), str(step.description))
    assert english == (
        "Your tables",
        "Add the tables of your dining room: without them there is no order per table, no split and no transfer.",
    )
    assert spanish == (
        "Tus mesas",
        "Añade las mesas de tu sala: sin ellas no hay comanda por mesa, ni dividir ni transferir.",
    )


def test_the_step_is_refreshed_on_what_changes_the_tables_in_use():
    # A table added (one or many), changed (switched off or on) or deleted. Never a zone: one with tables is not
    # deleted, and a zone does not decide whether its tables are in use.
    (step,) = table().setup
    assert list(step.refresh_on) == E.TABLE_EVENTS
    assert set(step.refresh_on) <= set(live_registry.subscribable[step.operation])


def test_the_steps_icon_is_registered():
    # `map-outline` waits in UI-REQUESTS.md, as the menu's.
    (step,) = table().setup
    icons = shell_icon_registry()
    assert f"'{step.icon.removeprefix('ion:')}'" in icons


def test_tables_brings_no_panels_and_no_bell_rows_to_the_home():
    assert (table().widgets, table().bell) == ([], [])
