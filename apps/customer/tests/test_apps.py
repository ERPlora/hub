"""The customer app declares its module metadata, its menu, its permissions, what each role gets and
its operations, every one usable by the assistant (``ai``)."""

import pytest
from django.apps import apps
from django.utils import translation
from live.meta import Category, LiveAppConfig, Nav, module_configs, permissions_for_role
from live.operations import AI, INTERNAL, registry

from base.assistant.cards import check_of
from base.tenancy.tests.business import HUB_DB
from base.tests import help_videos

PERMISSIONS = [
    "customer.view",
    "customer.manage",
    "customer.configure",
    "customer.merge",
    "customer.export",
    "customer.delete",
    "customer.erase",
    "customer.record_activity",
]

#: Every operation of the app, with its permission. The purchase commands and the restore of a deleted card are the
#: system's only: their permission is declared by no app, so only the system context (``*``) holds it, as the
#: product's ``internal`` commands.
OPERATIONS = {
    # queries
    "customer.customer.list": "customer.view",
    "customer.customer.detail": "customer.view",
    "customer.customer.stats": "customer.view",
    "customer.customer.by_phone": "customer.view",
    "customer.customer.export": "customer.export",
    "customer.group.list": "customer.view",
    "customer.tag.list": "customer.view",
    "customer.field.list": "customer.view",
    "customer.field_value.list": "customer.export",
    "customer.membership.list": "customer.export",
    "customer.activity.list": "customer.view",
    "customer.purchase.list": "customer.view",
    "customer.purchase.divergences": "customer.view",
    "customer.consent.state": "customer.view",
    "customer.consent.history": "customer.view",
    "customer.order.customer": "customer.view",
    "customer.order.list": "customer.view",
    # what names a record on the assistant's card (hub#513)
    "customer.group.detail": "customer.view",
    # what a write checks before its card: any of the permissions of its writes, checked inside
    "customer.customer.find": None,
    "customer.customer.merge_target": None,
    "customer.customer.duplicate": None,
    "customer.customer.said": None,
    "customer.group.find": None,
    "customer.tag.find": None,
    "customer.field.find": None,
    "customer.tag.detail": "customer.view",
    "customer.field.detail": "customer.view",
    "customer.order.get": "customer.view",
    # commands
    "customer.customer.create": "customer.manage",
    "customer.customer.update": "customer.manage",
    "customer.customer.import": "customer.manage",
    "customer.customer.set_groups": "customer.manage",
    "customer.customer.set_tags": "customer.manage",
    "customer.customer.delete": "customer.delete",
    "customer.customer.merge": "customer.merge",
    "customer.customer.erase": "customer.erase",
    "customer.customer.restore": "customer.restore",
    "customer.customer.recover": "customer.restore",
    "customer.note.add": "customer.manage",
    "customer.activity.add": "customer.record_activity",
    "customer.consent.grant": "customer.manage",
    "customer.consent.withdraw": "customer.manage",
    "customer.order.link": "customer.manage",
    # health data (CUSTOMER-F32)
    "customer.health.detail": "customer.view",
    "customer.health.grant": "customer.manage",
    "customer.health.withdraw": "customer.manage",
    "customer.health.update": "customer.manage",
    "customer.group.create": "customer.configure",
    "customer.group.update": "customer.configure",
    "customer.group.delete": "customer.delete",
    "customer.tag.create": "customer.configure",
    "customer.tag.update": "customer.configure",
    "customer.tag.delete": "customer.delete",
    "customer.field.create": "customer.configure",
    "customer.field.update": "customer.configure",
    "customer.field.delete": "customer.configure",
    "customer.purchase.record": "customer.record_purchase",
    "customer.purchase.void": "customer.record_purchase",
    "customer.purchase.refund": "customer.record_purchase",
}
#: Commands the assistant confirms before running: erasing, deleting, merging and bulk.
HIGH_RISK = {
    "customer.customer.import",
    "customer.customer.delete",
    "customer.customer.merge",
    "customer.customer.erase",
    "customer.group.delete",
    "customer.tag.delete",
    "customer.field.delete",
}
#: Open to API keys.
EXPOSED = {"customer.order.list", "customer.consent.state"}
#: Health data (CUSTOMER-F32, GDPR art. 9): for the screen only, never a tool of the assistant.
SCREEN_ONLY = {
    "customer.health.detail",
    "customer.health.grant",
    "customer.health.withdraw",
    "customer.health.update",
}
#: What only the system runs, by a permission declared by no app: no person's tool. The sale app's reactions
#: (``customer.record_purchase``) and the restore of a deleted card, whose only door is the recovery from a separate
#: copy (``customer.restore``, BASE-F114), as the card it makes again with what hung from it there (hub#1285).
SYSTEM_ONLY = {
    "customer.purchase.record",
    "customer.purchase.void",
    "customer.purchase.refund",
    "customer.customer.restore",
    "customer.customer.recover",
}
#: What names a card, a group, a tag, a custom field or an open order on the card of a write (hub#513), and what that
#: write checks before its card: only the card and its check read them, the model finds those records in their lists.
CARD_ONLY = {
    "customer.customer.find",
    "customer.customer.merge_target",
    "customer.customer.duplicate",
    "customer.customer.said",
    "customer.group.find",
    "customer.tag.find",
    "customer.field.find",
    "customer.group.detail",
    "customer.tag.detail",
    "customer.field.detail",
    "customer.order.get",
}
#: What only an export of the business reads: every value the cards keep in their custom fields, and who is in each
#: group and tag.
FILE_ONLY = {"customer.field_value.list", "customer.membership.list"}
#: The writes whose card says their data by a summary of their own (the rows of a file by their names, the custom
#: fields by their values, the words a consent stores): a dict, since ``AI`` holds no summary.
CARD_SUMMARY = {"customer.customer.import", "customer.customer.update", "customer.consent.grant"}
#: The writes that check the record a person names in words, before their card, with the read that card names it by
#: (BASE-F97): a dict, since ``AI`` holds no check.
CHECKED = {
    "customer.customer.update": "customer.customer.find",
    "customer.customer.set_groups": "customer.customer.find",
    "customer.customer.set_tags": "customer.customer.find",
    "customer.customer.delete": "customer.customer.find",
    "customer.customer.erase": "customer.customer.find",
    "customer.customer.merge": ("customer.customer.merge_target", "customer.customer.duplicate"),
    "customer.group.update": "customer.group.find",
    "customer.group.delete": "customer.group.find",
    "customer.tag.update": "customer.tag.find",
    "customer.tag.delete": "customer.tag.find",
    "customer.field.update": "customer.field.find",
    "customer.field.delete": "customer.field.find",
    "customer.note.add": "customer.customer.said",
    "customer.activity.add": "customer.customer.said",
    "customer.consent.grant": "customer.customer.said",
    "customer.consent.withdraw": "customer.customer.said",
    "customer.order.link": "customer.customer.said",
}


def customer():
    return apps.get_app_config("customer")


def customer_operations():
    return {name: op for name, op in registry.items() if name.startswith("customer.")}


def test_customer_is_a_live_app_that_requires_nothing():
    config = customer()
    assert isinstance(config, LiveAppConfig)
    assert config.name == "apps.customer"
    assert config.requires == []


def test_customer_is_a_free_module_of_the_people_group():
    config = customer()
    assert config.kind == "app"
    assert config in module_configs()
    assert config.category is Category.PEOPLE
    assert config.premium is False
    assert config.icon == "ion:people-outline"
    with translation.override("en"):
        assert str(config.verbose_name) == "Customers"


def test_customer_is_listed_in_the_store_for_every_vertical():
    # One line for the store, one paragraph, and the verticals it ships with.
    config = customer()
    with translation.override("en"):
        assert 0 < len(str(config.summary)) <= 120
        assert "\n" not in str(config.summary)
        assert str(config.description)
    assert config.verticals == ["distribution", "hair_salon", "invoicing", "restaurant"]
    assert config.listed is True


def test_permissions():
    assert list(customer().permissions) == PERMISSIONS


def test_roles_are_the_four_customer_roles_with_the_hub_prefix():
    assert set(customer().role_permissions) == {
        "hub_owner",
        "hub_admin",
        "hub_manager",
        "hub_employee",
    }


def test_owner_and_admin_may_do_everything():
    config = customer()
    for role in ("hub_owner", "hub_admin"):
        assert permissions_for_role([config], role) == set(PERMISSIONS)


def test_the_manager_keeps_the_products_manager_rights():
    # Everything but deleting cards, groups and tags and erasing personal data (admin only).
    assert permissions_for_role([customer()], "hub_manager") == {
        "customer.view",
        "customer.manage",
        "customer.configure",
        "customer.merge",
        "customer.export",
        "customer.record_activity",
    }


def test_the_employee_works_the_counter():
    # The employee searches, attaches, quick-adds, edits the sheet and records consent at the counter.
    assert permissions_for_role([customer()], "hub_employee") == {
        "customer.view",
        "customer.manage",
    }


def test_navigation_is_the_products_four_tabs_with_registered_icons():
    # The product's tabs: Customers, Groups, Tags and Fields, with the product's icons, all registered by the shell
    # (`ION_ICONS` of @erplora/ui; pricetags since 673e625).
    entries = customer().navigation
    assert all(isinstance(entry, Nav) for entry in entries)
    with translation.override("en"):
        assert [
            (entry.id, str(entry.label), entry.path, entry.icon) for entry in entries
        ] == [
            ("customers", "Customers", "/customer/customers", "ion:people-outline"),
            ("groups", "Groups", "/customer/groups", "ion:people-outline"),
            ("tags", "Tags", "/customer/tags", "ion:pricetags"),
            ("fields", "Fields", "/customer/fields", "ion:layers-outline"),
        ]


# Operations: the whole inventory, each with its permission and the assistant's contract


def test_every_operation_and_its_permission():
    assert {
        name: op.permission for name, op in customer_operations().items()
    } == OPERATIONS


def test_the_system_only_permission_is_declared_by_no_app():
    # Owner and admin get every declared permission: declaring them would let them record purchases or restore cards.
    declared = {
        permission
        for config in apps.get_app_configs()
        for permission in getattr(config, "permissions", [])
    }
    assert {"customer.record_purchase", "customer.restore"}.isdisjoint(declared)


def test_every_operation_tells_the_assistant_what_it_does():
    """Typed (``AI``), or a dict with its card's summary or its check, with what it does and how people ask for it in
    English and Spanish (test_assistant_asks.py); the screen's health data, the sale's reactions and what names a record
    on the card are no tool (``INTERNAL``)."""
    for name, op in customer_operations().items():
        if name in SCREEN_ONLY | SYSTEM_ONLY | CARD_ONLY | FILE_ONLY:
            assert op.ai is INTERNAL, name
            continue
        if name in CARD_SUMMARY:
            assert isinstance(op.ai, dict) and callable(op.ai["summary"]), name
        elif name not in CHECKED:
            assert isinstance(op.ai, AI), name
        assert check_of(op) == CHECKED.get(name), name
        spec = op.ai_spec()
        assert isinstance(spec, AI), name
        assert len(spec.description) > 20, name
        assert set(spec.asks) == {"en", "es"}, name


def test_commands_declare_their_risk_and_queries_do_not():
    for name, op in customer_operations().items():
        if name in SCREEN_ONLY | SYSTEM_ONLY | CARD_ONLY | FILE_ONLY:
            continue
        if op.kind == "command":
            expected = "high" if name in HIGH_RISK else "normal"
            assert op.ai_spec().risk == expected, name
        elif name == "customer.customer.export":
            # The one query the assistant confirms: it hands out the whole directory's personal data.
            assert op.ai_spec().risk == "high"
        else:
            assert op.ai_spec().risk == "normal", name


def test_api_keys_reach_what_the_product_exposed():
    assert {
        name for name, op in customer_operations().items() if op.expose_api
    } == EXPOSED


def test_its_help_window_plays_the_app_s_tour_in_spanish_and_in_english():
    assert customer().help.videos == {"es": "ggbb7gK64QA", "en": "Kqkvd9csYU0"}


#: The short video of each task, with the flows it shows: its Spanish and its English one.
TASK_VIDEOS = [
    (("CUSTOMER-F01", "CUSTOMER-F04", "CUSTOMER-F07"), "MyjzkT6rXfM", "Oa8rsR8S4e0"),
    (("CUSTOMER-F02",), "8MNU36kOqm8", "mpE7xid1hUM"),
    (("CUSTOMER-F08",), "3WazHMlQIkY", "DqXR6vfJffs"),
    (("CUSTOMER-F09",), "rxfPiVW4Dhw", "dI9ZQCy1tlg"),
    (("CUSTOMER-F03",), "qYp2QA6fiCQ", "PyQCw1irq2A"),
    (("CUSTOMER-F05",), "8TW6rkC6FPQ", "LIX3G55DuEQ"),
    (("CUSTOMER-F06",), "E98cCrGq7Cs", "TZzcrWmx-Sg"),
    (("CUSTOMER-F23",), "05K2nQZ_7cQ", "pAh0BU7ll1s"),
    (("CUSTOMER-F14", "CUSTOMER-F15"), "HOxJQoIca8Q", "A2ny2_gcsO8"),
    (("CUSTOMER-F13", "CUSTOMER-F12"), "FYTeu4vFu_A", "9I9ZK8qv3LA"),
    (("CUSTOMER-F27",), "qcRUx6geFOM", "PqBsh6c9Tws"),
    (("CUSTOMER-F28",), "j99LxL3KfoA", "NaUVuAl9Obw"),
    (("CUSTOMER-F29",), "yptV7z91fyM", "UoSCsyIBwto"),
    (("CUSTOMER-F32",), "ALlhXdz_DWA", "zsQt4kSH9_g"),
    (("CUSTOMER-F16",), "AKBG2a1EoL4", "4MVQPD6WbxE"),
]


@HUB_DB
@pytest.mark.parametrize("language", ["es", "en"])
def test_each_task_of_the_help_window_shows_its_short_videos_in_the_person_s_language(language):
    assert help_videos.shown("customer", language) == help_videos.by_task(TASK_VIDEOS, language)
