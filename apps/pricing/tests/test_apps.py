"""The pricing app declares its module metadata, its menu entries, its permissions, what each role gets,
and the assistant's contract of every operation (``ai`` and described input fields)."""

import pytest
from django.apps import apps
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role
from live.operations import INTERNAL, registry

from apps.pricing import assistant_card, queries, services  # noqa: F401  (importing them registers the operations)
from base import assistant
from base.assistant.cards import check_of
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos
from base.tests.shell_icons import shell_icon_registry

PERMISSIONS = ["pricing.view", "pricing.manage"]
#: The reads that find what a write takes by the words a person said, by the names that write gives its data: no tool
#: and no route, only the card's and the check's (hub#3364).
INTERNAL_READS = {
    "pricing.price_list.find",
    "pricing.price_item.find",
    "pricing.catalog.product",
    "pricing.catalog.service",
    "pricing.catalog.category",
    "pricing.catalog.group",
}
QUERIES = INTERNAL_READS | {
    "pricing.price_list.list",
    "pricing.price_list.get",
    "pricing.price_item.list",
    "pricing.price_item.get",
    "pricing.rule.list",
    "pricing.rule.get",
    "pricing.price.resolve",
    "pricing.catalog.get",
}
COMMANDS = {
    "pricing.price_list.create",
    "pricing.price_list.update",
    "pricing.price_list.set_default",
    "pricing.price_list.deactivate",
    "pricing.price_list.activate",
    "pricing.price_list.delete",
    "pricing.price_item.add",
    "pricing.price_item.update",
    "pricing.price_item.remove",
    "pricing.rule.create",
    "pricing.rule.update",
    "pricing.rule.deactivate",
    "pricing.rule.activate",
    "pricing.rule.delete",
    "pricing.catalog.forget_product",
    "pricing.catalog.recall_product",
    "pricing.catalog.forget_category",
    "pricing.catalog.forget_group",
    "pricing.catalog.refresh_service",
}
SYSTEM = {
    "pricing.catalog.forget_product",
    "pricing.catalog.recall_product",
    "pricing.catalog.forget_category",
    "pricing.catalog.forget_group",
    "pricing.catalog.refresh_service",
}
# What the assistant confirms before running: the general list, switching or deleting a list, removing a price,
# switching a rule off and deleting one.
HIGH_RISK = {
    "pricing.price_list.set_default",
    "pricing.price_list.deactivate",
    "pricing.price_list.activate",
    "pricing.price_list.delete",
    "pricing.price_item.remove",
    "pricing.rule.deactivate",
    "pricing.rule.delete",
}
# What an API key (erpk_live) reaches: the reads and the price sync.
EXPOSED = (QUERIES - INTERNAL_READS) | {
    "pricing.price_list.create",
    "pricing.price_list.update",
    "pricing.price_item.add",
    "pricing.price_item.update",
    "pricing.price_item.remove",
}


def pricing_app():
    return apps.get_app_config("pricing")


def pricing_operations():
    return {name: op for name, op in registry.items() if op.app_label == "pricing"}


def test_pricing_is_a_live_app_that_requires_inventory_and_customer():
    config = pricing_app()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.pricing"
    assert config.label == "pricing"
    # Products and categories are Inventory's, groups are Customers'; Services is read by name.
    assert config.requires == ["inventory", "customer"]


def test_pricing_is_a_free_module_of_the_catalog_group():
    config = pricing_app()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.CATALOG
    assert config.premium is False
    assert config.icon == "ion:pricetag"
    assert str(config.verbose_name) == "Price Lists"


def test_pricing_has_the_store_metadata_and_belongs_to_both_verticals():
    config = pricing_app()
    assert 0 < len(str(config.summary)) <= 120
    assert "\n" not in str(config.summary)
    assert str(config.description)
    assert config.verticals == ["distribution", "hair_salon", "restaurant"]
    assert config.listed is True


def test_permissions():
    assert list(pricing_app().permissions) == PERMISSIONS


def test_roles_are_the_four_customer_roles_with_the_hub_prefix():
    config = pricing_app()
    assert set(config.role_permissions) == {"hub_owner", "hub_admin", "hub_manager", "hub_employee"}
    for role in ("hub_owner", "hub_admin", "hub_manager"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    assert permissions_for_role([config], "hub_employee") == {"pricing.view"}


def test_every_granted_permission_is_declared():
    config = pricing_app()
    for granted in config.role_permissions.values():
        for permission in granted:
            assert permission == "pricing.*" or permission in config.permissions, permission


def test_navigation_is_price_lists_then_discounts_both_for_whoever_manages():
    entries = pricing_app().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    assert [(entry.id, str(entry.label), entry.icon, entry.path, entry.permission) for entry in entries] == [
        ("lists", "Price Lists", "ion:pricetag", "/pricing/lists", "pricing.manage"),
        ("discounts", "Discounts", "ion:ticket-outline", "/pricing/discounts", "pricing.manage"),
    ]


def test_the_discounts_entry_icon_is_registered_in_the_shell():
    assert "'ticket-outline'" in shell_icon_registry()


# The operations and the assistant's contract


def test_the_operations_of_the_app():
    operations = pricing_operations()
    assert {name for name, op in operations.items() if op.kind == "query"} == QUERIES
    assert {name for name, op in operations.items() if op.kind == "command"} == COMMANDS


#: The writes whose card says each quantity tier they send as the Rules table paints it (``ai={"items": …}``).
TIERS_SAID = {"pricing.rule.create", "pricing.rule.update"}


#: The writes that check what they take by the words said before their card (``ai={"check": …}``), with the reads that
#: find it as the write will: words several records fit, or none, draw no card and the model asks which one.
CHECKED = {
    **dict.fromkeys(
        (
            "pricing.price_list.activate",
            "pricing.price_list.deactivate",
            "pricing.price_list.delete",
            "pricing.price_list.set_default",
        ),
        "pricing.price_list.get",
    ),
    "pricing.price_list.create": "pricing.catalog.group",
    "pricing.price_list.update": ("pricing.price_list.get", "pricing.catalog.group"),
    "pricing.price_item.add": ("pricing.price_list.find", "pricing.catalog.product", "pricing.catalog.service"),
    "pricing.price_item.remove": "pricing.price_item.find",
    **dict.fromkeys(("pricing.rule.activate", "pricing.rule.deactivate", "pricing.rule.delete"), "pricing.rule.get"),
    "pricing.rule.create": (
        "pricing.catalog.category", "pricing.catalog.product", "pricing.catalog.service", "pricing.catalog.group",
    ),
    "pricing.rule.update": (
        "pricing.rule.get",
        "pricing.catalog.category",
        "pricing.catalog.product",
        "pricing.catalog.service",
        "pricing.catalog.group",
    ),
}


def test_the_writes_that_check_what_they_take_by_words_before_their_card():
    assert {name: check_of(op) for name, op in pricing_operations().items() if check_of(op)} == CHECKED


def test_every_operation_tells_the_assistant_what_it_does():
    for name, op in pricing_operations().items():
        if name in INTERNAL_READS:
            assert op.ai is INTERNAL, name
            continue
        assert isinstance(op.ai, dict), name
        assert str(op.ai.get("description", "")).strip(), name
        expected = {"description", "risk"} if op.kind == "command" else {"description"}
        if assistant.tools.is_tool(op):  # a tool says what a person types to ask for it (live.E020); a reaction, no
            expected |= {"asks"}
        if name in CHECKED:
            expected |= {"check"}
        if name in TIERS_SAID:
            expected |= {"items"}
            assert op.ai["items"] == {"tiers": assistant_card.tiers}, name
        assert set(op.ai) == expected, name
        if op.kind == "command":
            assert op.ai["risk"] in {"normal", "high"}, name


def test_the_high_risk_commands():
    assert {name for name, op in pricing_operations().items() if (op.ai or {}).get("risk") == "high"} == HIGH_RISK


def test_every_input_field_is_described_for_the_assistant():
    missing = [
        f"{op.name}: {field_name}"
        for op in pricing_operations().values()
        for field_name, field in op.input.model_fields.items()
        if not (field.description or "").strip()
    ]
    assert missing == []


def test_what_an_api_key_reaches():
    assert {name for name, op in pricing_operations().items() if op.expose_api} == EXPOSED


def test_the_view_permission_reads_and_the_manage_permission_writes():
    for name, op in pricing_operations().items():
        if name in SYSTEM:
            continue
        assert op.permission == ("pricing.view" if op.kind == "query" else "pricing.manage"), name


def test_the_reactions_are_run_only_by_the_platform():
    # No role holds the system permission: no person and no API key reaches a reaction.
    for name in SYSTEM:
        assert registry[name].permission == "pricing.system", name
    assert "pricing.system" not in pricing_app().permissions


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert pricing_app().help.videos == {"es": "cL0GmPik7GY", "en": "8fbHffF_tRg"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("PRICING-F02", "PRICING-F03", "PRICING-F05"), "PcXCOovdV4g", "KSGMcNbYdU4"),
    (("PRICING-F04",), "-pxJmxIpO7c", "0AuaTApG1TM"),
    (("PRICING-F06", "PRICING-F07", "PRICING-F08"), "hsA1bvxJvAw", "Hf_-Vn1_dOk"),
    (("PRICING-F09", "PRICING-F10", "PRICING-F11", "PRICING-F12"), "R4voL1_MuGQ", "pWjQIHi7V34"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("pricing", language) == help_videos.by_task(TASK_VIDEOS, language)
