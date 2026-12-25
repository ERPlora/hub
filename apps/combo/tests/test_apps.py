"""The combo app declares its module metadata, its menu entry, its permissions, what each role gets and
the assistant's contract of every operation (``ai`` and described input fields)."""

import pytest
from django.apps import apps
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role
from live.operations import INTERNAL, registry

from apps.combo import queries, services  # noqa: F401  (importing them registers the operations)
from base import assistant, public_door
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos

PERMISSIONS = ["combo.view", "combo.manage", "combo.public"]
#: The reads that find what a write takes by the words a person said (``queries.said``).
CHECKING_WORDS = {
    "combo.combo.find",
    "combo.group.find",
    "combo.option.course",
    "combo.option.find",
    "combo.option.product",
    "combo.option.new_product",
}
#: The reads a write checks its data with before its card, or that name them on it: they ask what the writes ask.
CHECKING = CHECKING_WORDS | {"combo.option.bulk_check", "combo.combo.renew_check"}
QUERIES = {
    "combo.combo.list",
    "combo.combo.get",
    "combo.combo.for_sale",
    # The menus at the price a customer pays, which the online menu reads (COMBO-F17).
    "combo.combo.for_customer",
    "combo.combo.resolve",
    # The menu's image (COMBO-F14).
    "combo.combo.suggest_image",
    # What names a dish (hub#561) and a course (hub#669) on the assistant's card: the model reads them with their menu.
    "combo.option.get",
    "combo.group.get",
    # What several new choices name, checked before its card (hub#2213).
    "combo.option.bulk_check",
    # What a change of the dishes for those of a photo names, checked before its card (COMBO-F20).
    "combo.combo.renew_check",
    # What a write takes by the words a person said, found as it finds it, before its card (hub#3364).
    *CHECKING_WORDS,
    # The menus' public page, read by whoever opens it without a session (COMBO-F17).
    "combo.public.menu",
    # The QR of that page: the file its window downloads and the card the common QR piece prints (COMBO-F18).
    "combo.qr.get",
    "combo.qr.cards",
}
#: The read of the menus' public page: the one permission its visitor holds, no tool and no route.
PUBLIC_READS = {"combo.public.menu"}
#: The reads that are no assistant tool.
INTERNAL_READS = {
    "combo.combo.for_customer",
    "combo.option.get",
    "combo.group.get",
    "combo.qr.get",
    "combo.qr.cards",
} | CHECKING | PUBLIC_READS
COMMANDS = {
    "combo.combo.create",
    "combo.combo.update",
    "combo.combo.delete",
    "combo.group.create",
    "combo.group.update",
    "combo.group.delete",
    "combo.group.reorder",
    "combo.option.create",
    "combo.option.bulk_create",
    "combo.option.update",
    "combo.option.delete",
    "combo.option.reorder",
    "combo.option.drop_product",
    "combo.combo.set_image",
    "combo.combo.upload_image",
    # On sale or off the till, one tap on the assistant's card (hub#2216).
    "combo.combo.set_active",
    # On the menus' public page or off it, one tap too (COMBO-F16), as the website publishes and unpublishes.
    "combo.combo.publish",
    "combo.combo.unpublish",
    # The dishes of a menu changed for those of a photo, in one write (COMBO-F20).
    "combo.combo.renew",
    # A menu, and a course, made again from a separate copy (BASE-F114, COMBO-F15).
    "combo.combo.recover",
    "combo.group.recover",
}
#: What only the platform runs: the reaction to Inventory's deletion and the recovery from a separate copy.
SYSTEM_ONLY = {"combo.option.drop_product", "combo.combo.recover", "combo.group.recover"}
#: What only the recovery from a separate copy runs: no tool.
RECOVERY_ONLY = {"combo.combo.recover", "combo.group.recover"}
# What the assistant confirms before running: whatever deletes, and a menu's change, which may change how
# it is billed (eaten in or to take away, its VAT category): the risk is per operation, not per field.
HIGH_RISK = {
    "combo.combo.update",
    "combo.combo.delete",
    "combo.group.delete",
    "combo.option.delete",
    "combo.option.drop_product",
    # Changing the dishes for those of a photo removes choices and may change the closed price (COMBO-F20).
    "combo.combo.renew",
}
#: The writes of the assistant whose record is the menu, said by its id or by its name: each one checks it with the
#: menu's read before its card (hub#1217), so a name two menus fit or none has draws no card.
CHECKED_BY_THE_MENU = {
    "combo.combo.delete",
    "combo.combo.set_active",
    "combo.combo.set_image",
    "combo.combo.publish",
    "combo.combo.unpublish",
    "combo.combo.update",
    "combo.group.reorder",
}
#: The writes of the assistant whose record is a course said by its id or by its name inside its menu: each one checks
#: it with that record's own read (hub#1231) — the menu's would read a course's id as a menu's.
CHECKED_BY_THE_COURSE = {"combo.group.delete", "combo.group.update"}
#: The read each write checks its record with before its card, in order: the menu, course or choice it takes, then
#: the product it offers or the dishes of a photo (hub#2213, hub#3364).
CHECKS = {
    **dict.fromkeys(CHECKED_BY_THE_MENU, "combo.combo.get"),
    **dict.fromkeys(CHECKED_BY_THE_COURSE, "combo.group.find"),
    "combo.group.create": "combo.combo.find",
    "combo.option.create": ("combo.option.course", "combo.option.product"),
    "combo.option.bulk_create": ("combo.option.course", "combo.option.bulk_check"),
    "combo.option.reorder": "combo.option.course",
    "combo.option.update": ("combo.option.find", "combo.option.new_product"),
    "combo.option.delete": "combo.option.find",
    "combo.combo.renew": ("combo.combo.find", "combo.combo.renew_check"),
}
#: The writes whose card says what they will do in words of its own: the change of a menu's dishes for those of a
#: photo, course by course (COMBO-F20).
SUMMARISED = {"combo.combo.renew"}


def combo_app():
    return apps.get_app_config("combo")


def combo_operations():
    return {name: op for name, op in registry.items() if op.app_label == "combo"}


def test_combo_is_a_live_app_that_requires_inventory_and_tax():
    config = combo_app()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.combo"
    assert config.label == "combo"
    # Its choices are Inventory's products; a menu eaten in has a Taxes category of its own.
    assert config.requires == ["inventory", "tax"]


def test_combo_is_a_free_module_of_the_catalog_group():
    config = combo_app()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.CATALOG
    assert config.premium is False
    assert config.icon == "ion:layers-outline"
    assert str(config.verbose_name) == "Menus and combos"


def test_combo_has_the_store_metadata_and_belongs_to_the_restaurant():
    config = combo_app()
    assert 0 < len(str(config.summary)) <= 120
    assert "\n" not in str(config.summary)
    assert str(config.description)
    assert config.verticals == ["restaurant"]
    assert config.listed is True


def test_permissions():
    assert list(combo_app().permissions) == PERMISSIONS


def test_roles_are_the_four_customer_roles_with_the_hub_prefix():
    assert set(combo_app().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
    }


def test_the_manager_builds_menus_and_the_employee_reads_them():
    config = combo_app()
    for role in ("hub_owner", "hub_admin", "hub_manager"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    assert permissions_for_role([config], "hub_employee") == {"combo.view"}


def test_every_granted_permission_is_declared():
    config = combo_app()
    for granted in config.role_permissions.values():
        for permission in granted:
            assert permission == "combo.*" or permission in config.permissions, (
                permission
            )


def test_navigation_is_the_one_entry_of_the_old_module_with_a_registered_icon():
    entries = combo_app().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [
        (entry.id, str(entry.label), entry.icon, entry.path) for entry in entries
    ] == [
        ("menus", "Menus", "ion:layers-outline", "/combo/menus"),
    ]


# The operations and the assistant's contract


def test_the_operations_of_the_app():
    operations = combo_operations()
    assert {name for name, op in operations.items() if op.kind == "query"} == QUERIES
    assert {name for name, op in operations.items() if op.kind == "command"} == COMMANDS


def test_every_operation_tells_the_assistant_what_it_does():
    operations = combo_operations()
    assert {name for name, op in operations.items() if op.ai is INTERNAL} == INTERNAL_READS | RECOVERY_ONLY
    for name, op in operations.items():
        if name in INTERNAL_READS | RECOVERY_ONLY:
            continue
        assert isinstance(op.ai, dict), name
        assert str(op.ai.get("description", "")).strip(), name
        expected = {"description", "risk"} if op.kind == "command" else {"description"}
        # What a person types to ask for it (``asks``, hub#1091): combo is listed in LIVE_ASSISTANT_ASKS_REQUIRED. The
        # upload of the form's own photo and the reaction to Inventory's deletion declare ``ai`` and are no tool.
        if assistant.tools.is_tool(op):
            expected.add("asks")
        if name in CHECKS:
            expected.add("check")
            assert op.ai["check"] == CHECKS[name], name
        if name in SUMMARISED:
            expected.add("summary")
        assert set(op.ai) == expected, name
        if op.kind == "command":
            assert op.ai["risk"] in {"normal", "high"}, name


def test_the_high_risk_commands():
    assert {
        name for name, op in combo_operations().items() if op.ai is not INTERNAL and op.ai.get("risk") == "high"
    } == HIGH_RISK


def test_every_input_field_is_described_for_the_assistant():
    missing = [
        f"{op.name}: {field_name}"
        for op in combo_operations().values()
        for field_name, field in op.input.model_fields.items()
        if not (field.description or "").strip()
    ]
    assert missing == []


def test_every_operation_but_the_reaction_is_open_to_api_keys():
    exposed = {name for name, op in combo_operations().items() if op.expose_api}
    assert exposed == (QUERIES | COMMANDS) - SYSTEM_ONLY - INTERNAL_READS


def test_reading_needs_view_and_writing_needs_manage():
    """A read a write checks its data with asks what the write asks: whoever builds menus without seeing them gets the
    card of what they build."""
    for name, op in combo_operations().items():
        if name in SYSTEM_ONLY | PUBLIC_READS:
            continue
        assert op.permission == (
            "combo.view" if op.kind == "query" and name not in CHECKING else "combo.manage"
        ), name


def test_the_reaction_and_the_recovery_are_run_only_by_the_platform():
    # No role holds the system permission: no person and no API key reaches them.
    assert {name: registry[name].permission for name in SYSTEM_ONLY} == dict.fromkeys(SYSTEM_ONLY, "combo.system")
    assert "combo.system" not in combo_app().permissions


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert combo_app().help.videos == {"es": "lD2ucK9wKq8", "en": "O7MO-x7zeZA"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("COMBO-F02", "COMBO-F03", "COMBO-F04"), "yzOQ3_7BavE", "H3yU_v0zMOg"),
    (("COMBO-F05",), "HJERGbDq7EM", "OvK6JKkYZUY"),
    (("COMBO-F06",), "yWBBjnHESIU", "8L4Z85dEmDQ"),
    (("COMBO-F12",), "ohXQusLVaaA", "GvBb0_DhBgw"),
    (("COMBO-F14",), "WzjAZGjL4N4", "Lbm-ArC_AMU"),
    (("COMBO-F06",), "pqsvhM41p9E", "E2zAyDUhJtU"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("combo", language) == help_videos.by_task(TASK_VIDEOS, language)


def test_the_menus_page_is_a_public_page_of_its_own():
    """COMBO-F17: base's public door serves it at /p/<slug>/menu, and whoever opens it holds ``combo.public`` and nothing
    else; its one read asks exactly that."""
    assert combo_app().public_pages == {"menu": "combo.public"}
    assert public_door.pages()["menu"] == public_door.Entry("combo", "combo.public")
    assert {name: registry[name].permission for name in PUBLIC_READS} == {"combo.public.menu": "combo.public"}
