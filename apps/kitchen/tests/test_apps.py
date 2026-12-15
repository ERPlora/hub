"""The kitchen app declares its module metadata, its menu, its permissions and what each role gets
(WORKBOOK «Quién puede qué»)."""

import pytest
from django.apps import apps
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role

from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos

PERMISSIONS = [
    "kitchen.view_ticket",
    "kitchen.add_ticket",
    "kitchen.change_ticket",
    "kitchen.complete_ticket",
    "kitchen.cancel_ticket",
    "kitchen.delete_ticket",
    "kitchen.manage_station",
    "kitchen.change_settings",
    "kitchen.view_log",
]
#: The cook and the waiter only move states: no cancel, no delete, no stations, no settings.
EMPLOYEE = {
    "kitchen.view_ticket",
    "kitchen.add_ticket",
    "kitchen.change_ticket",
    "kitchen.complete_ticket",
    "kitchen.view_log",
}


def kitchen():
    return apps.get_app_config("kitchen")


def test_kitchen_is_a_live_app():
    config = kitchen()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.kitchen"
    assert config.label == "kitchen"


def test_kitchen_is_a_free_module_of_the_restaurant_group_with_a_registered_icon():
    config = kitchen()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.RESTAURANT
    assert config.premium is False
    # Registered in the shell (ION_ICONS); the old `restaurant-outline` waits in UI-REQUESTS.md.
    assert config.icon == "ion:ticket-outline"
    assert str(config.verbose_name) == "Kitchen"


def test_kitchen_requires_sale_and_inventory():
    # A ticket is a round of a check of Sales; a dish goes to the station of its product or category.
    assert kitchen().requires == ["sale", "inventory"]


def test_kitchen_is_in_the_store_and_in_the_restaurant_template():
    config = kitchen()
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.verticals == ["restaurant"]
    assert config.listed is True


def test_permissions_are_the_workbook_ones():
    assert list(kitchen().permissions) == PERMISSIONS


def test_roles_are_the_four_customer_roles_with_the_hub_prefix():
    assert set(kitchen().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
    }


def test_what_each_role_gets():
    config = kitchen()
    for role in ("hub_owner", "hub_admin", "hub_manager"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    assert permissions_for_role([config], "hub_employee") == EMPLOYEE


def test_navigation_is_the_four_sections_of_the_old_module_and_its_settings_with_registered_icons():
    entries = kitchen().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [(entry.id, str(entry.label), entry.icon, entry.path, entry.permission) for entry in entries] == [
        ("display", "Display", "ion:desktop-outline", "/kitchen/display", "kitchen.view_ticket"),
        ("tickets", "Tickets", "ion:list-outline", "/kitchen/tickets", "kitchen.view_ticket"),
        ("stations", "Stations", "ion:layers-outline", "/kitchen/stations", "kitchen.manage_station"),
        ("history", "History", "ion:time-outline", "/kitchen/history", "kitchen.view_log"),
        ("settings", "Settings", "ion:settings-outline", "/kitchen/settings", "kitchen.change_settings"),
    ]


def test_every_new_ticket_has_a_device_notice_that_opens_the_kitchen_display():
    from live.meta import DeviceNotice

    [notice] = kitchen().notices
    assert isinstance(notice, DeviceNotice)
    assert (notice.key, notice.operation) == ("received", "kitchen.ticket.notices")
    assert [str(text) for text in notice.title] == [
        "New kitchen ticket · {label}",
        "New kitchen ticket · {number}",
    ]
    assert [str(text) for text in notice.body] == ["{dish_names}", "Waiter: {waiter}"]
    assert notice.route == "/kitchen/display"
    assert notice.permission == "kitchen.view_ticket"
    assert notice.refresh_on == [
        "kitchen.ticket.received",
        "kitchen.ticket.created",
        "sale.order.fired",
    ]


#: The reads that are no assistant tool: what names a station and a dish on the assistant's card (hub#671), the
#: model reads the stations from their list and the dishes with their ticket; the printers a station may name,
#: which the station's dialog offers and which check the station's writes before their card (the model reads the
#: printers from Printing); the product or the category of Inventory a route or a dish takes by the words said,
#: found as the write finds it (the model reads them from Inventory); and the catalogue a station's window offers, each
#: category and product with the station it goes to (the model reads the routing from its list).
INTERNAL_READS = {
    "kitchen.station.get",
    "kitchen.station.scope",
    "kitchen.item.get",
    "kitchen.station.printers",
    "kitchen.routing.product",
    "kitchen.routing.category",
    "kitchen.item.product",
    "kitchen.ticket.products",
    "kitchen.routing.catalog",
}
#: The internal reads a screen calls.
SCREEN_READS = {"kitchen.station.printers", "kitchen.routing.catalog"}
#: The writes whose card orders its data (``ai={"summary": …}``): a ticket by hand says its dishes after where it goes.
SUMMARIZED = {"kitchen.ticket.create"}
#: The tools that do what their name does not say (``ai={"does": …}``): recalling a ticket takes it off the pass.
DOES = {"kitchen.ticket.recall": ("withdraw",)}
#: The writes that check their data before their card (``ai={"check": …}``), and with which reads: a ticket or a station
#: taken by its id or by the words said, which a name several fit, or none, draws no card for (hub#3355); the product or
#: the category of a route and the products of a ticket's dishes, the same (hub#3364); a station's printer, one the
#: business has; and the station whose whole routing is replaced, as the station named by any other write.
CHECKED = {
    **dict.fromkeys(("kitchen.item.bump", "kitchen.item.recall"), ("kitchen.ticket.get", "kitchen.station.scope")),
    **dict.fromkeys(
        (
            "kitchen.ticket.cancel",
            "kitchen.ticket.delete",
            "kitchen.ticket.ready",
            "kitchen.ticket.recall",
            "kitchen.ticket.reprint",
            "kitchen.ticket.serve",
            "kitchen.ticket.set_rush",
            "kitchen.ticket.start",
        ),
        "kitchen.ticket.get",
    ),
    "kitchen.routing.set": ("kitchen.station.get", "kitchen.routing.product", "kitchen.routing.category"),
    "kitchen.routing.clear": ("kitchen.routing.product", "kitchen.routing.category"),
    "kitchen.routing.replace": "kitchen.station.get",
    "kitchen.ticket.create": "kitchen.ticket.products",
    "kitchen.station.delete": "kitchen.station.get",
    "kitchen.station.create": "kitchen.station.printers",
    "kitchen.station.update": ("kitchen.station.get", "kitchen.station.printers"),
}


def declared_by(op) -> set[str]:
    """What the ``ai=`` of a tool of Kitchen declares besides what a person types to ask for it: a command its risk, and
    what each table above gives it."""
    expected = {"description", "risk"} if op.kind == "command" else {"description"}
    for key, table in (("summary", SUMMARIZED), ("does", DOES), ("check", CHECKED)):
        if op.name in table:
            expected.add(key)
    return expected


def test_every_operation_is_a_tool_of_the_assistant():
    # The assistant uses the app by voice and text with the user's own session: the operation's
    # permission is its only door. A command says its risk; a read has none.
    from live.operations import AI, INTERNAL, MIN_ASKS, registry

    operations = [op for name, op in registry.items() if name.startswith("kitchen.")]
    assert len(operations) == 40
    assert {op.name for op in operations if op.ai is INTERNAL} == INTERNAL_READS
    for op in operations:
        if op.name in INTERNAL_READS:
            assert (op.kind, op.expose_api) == ("query", op.name in SCREEN_READS), op.name
            continue
        assert isinstance(op.ai, dict) and op.ai.get("description"), op.name
        expected = declared_by(op)
        if isinstance(op.ai_spec(), AI):  # a tool says what a person types to ask for it (live.E020)
            expected |= {"asks"}
            said = {language: len(op.ai.get("asks", {}).get(language, ())) for language in ("en", "es")}
            assert min(said.values()) >= MIN_ASKS, (op.name, said)
        assert set(op.ai) == expected, op.name
        assert op.ai.get("does", ()) == DOES.get(op.name, ()), op.name
        assert op.ai.get("check") == CHECKED.get(op.name), op.name
        if op.kind == "command":
            assert op.ai["risk"] in {"normal", "high"}, op.name


def test_the_delicate_writes_are_high_risk():
    from live.operations import get

    for name in (
        "kitchen.ticket.cancel",
        "kitchen.ticket.delete",
        "kitchen.station.delete",
    ):
        assert get(name).ai["risk"] == "high", name


def test_every_input_field_says_what_it_is():
    # The assistant reads the JSON Schema of each input: a field without a description is a guess.
    from live.operations import registry

    for name, op in registry.items():
        if not name.startswith("kitchen."):
            continue
        for field, info in op.input.model_fields.items():
            assert info.description, f"{name}: {field}"


def test_the_reaction_to_sales_is_the_systems_only():
    # kitchen.ticket.sync runs as the system (the relay's reaction to Sales): no role holds its permission.
    from live.operations import get

    assert get("kitchen.ticket.sync").permission == "kitchen.system"
    assert "kitchen.system" not in kitchen().permissions


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert kitchen().help.videos == {"es": "rowV_0Chbus", "en": "2PDPgXCpbic"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("KITCHEN-F11", "KITCHEN-F13"), "8NFM7vaJ5p4", "h3M9UuelYn4"),
    (("KITCHEN-F12",), "Y8_ivChjSPI", "IH2ppGCdFts"),
    (("KITCHEN-F14",), "zRBB-uH4PMU", "U2OSH7MKZSA"),
    (("KITCHEN-F01", "KITCHEN-F02", "KITCHEN-F03"), "v3Puf35Z5GI", "JiZOKyJrxao"),
    (("KITCHEN-F04",), "7iCI2JEd3Kc", "nLW-JNwjaHg"),
    (("KITCHEN-F23", "KITCHEN-F21", "KITCHEN-F22"), "W_n1BO7-JAo", "DcjXI7skkTM"),
    (("KITCHEN-F25",), "vsJb8JjxaLc", "TIRYmfyjBgw"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("kitchen", language) == help_videos.by_task(TASK_VIDEOS, language)
