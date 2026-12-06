"""Redsys declares its module metadata, its permissions and what each role gets."""

import inspect

from django.apps import apps
from live.meta import Category, Help, LiveAppConfig, module_configs, permissions_for_role
from live.operations import registry

from apps.redsys import models

#: What nobody's role names: Online orders adds the first to its page's visitor, the second comes with Redsys's notice.
NOBODYS = {"redsys.pay", "redsys.notify"}
VIEW, CHANGE, SETTINGS = "redsys.view_payment", "redsys.change_payment", "redsys.manage_settings"


def redsys():
    return apps.get_app_config("redsys")


def test_redsys_is_a_sales_module_that_requires_sales_and_comes_in_no_template():
    config = redsys()
    assert isinstance(config, LiveAppConfig)
    assert (config.name, config.label, config.kind) == ("apps.redsys", "redsys", "app")
    assert config in module_configs()
    assert config.requires == ["sale"]
    assert config.category is Category.SALES
    assert config.verticals == []
    assert config.premium is False
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)


def test_it_is_in_the_store_with_its_help_ready():
    config = redsys()
    assert config.listed is True
    assert isinstance(config.help, Help)
    # The customer pays on Online orders' table page: Redsys opens no page of its own.
    assert not hasattr(config, "public_pages")


def test_the_notification_centre_counts_the_receipts_to_print_and_the_refunds_to_settle():
    assert [(counter.key, counter.operation, counter.permission) for counter in redsys().bell] == [
        ("receipts_to_print", "redsys.payment.count_to_print", "redsys.view_payment"),
        ("refunds_to_settle", "redsys.refund.count_pending", "redsys.change_payment"),
    ]


def test_it_takes_redsys_s_signed_notice_by_the_hub_s_door_with_its_own_permission():
    assert redsys().public_notifications == ["redsys.notify"]


def test_its_menu_opens_with_the_payments_and_keeps_settings_for_whoever_changes_them():
    entries = [(nav.id, str(nav.label), nav.icon, nav.path, nav.permission) for nav in redsys().navigation]
    assert entries == [
        ("payments", "Online payments", "ion:card-outline", "/redsys/payments", VIEW),
        ("settings", "Settings", "ion:settings-outline", "/redsys/settings", SETTINGS),
    ]


def test_its_permissions_and_what_each_role_gets():
    config = redsys()
    assert set(config.permissions) == {VIEW, CHANGE, SETTINGS, *NOBODYS}
    assert {role: permissions_for_role([config], role) for role in config.role_permissions} == {
        "hub_owner": {VIEW, CHANGE, SETTINGS},
        "hub_admin": {VIEW, CHANGE, SETTINGS},
        "hub_manager": {VIEW, CHANGE},
        "hub_employee": {VIEW},
    }


def test_its_operations_are_its_reads_and_its_writes():
    assert sorted(name for name in registry if name.startswith("redsys.")) == [
        "redsys.payment.count_to_print", "redsys.payment.get", "redsys.payment.list", "redsys.payment.mark_not_paid",
        "redsys.payment.mark_paid", "redsys.payment.notify", "redsys.payment.offer", "redsys.payment.print_receipt",
        "redsys.payment.receipt", "redsys.payment.start", "redsys.payment.status",
        "redsys.refund.claim", "redsys.refund.count_pending", "redsys.refund.get", "redsys.refund.mark_done",
        "redsys.refund.record", "redsys.refund.request", "redsys.refund.retry",
        "redsys.settings.get", "redsys.settings.set_key", "redsys.settings.update",
    ]  # fmt: skip


def test_every_model_of_its_own_says_why_it_stays_out_of_an_export():
    own = {name for name, value in inspect.getmembers(models, inspect.isclass) if value.__module__ == models.__name__}
    assert redsys().blueprint_stays == {
        "Settings": "outside",
        "Payment": "history",
        "Refund": "history",
        "OrderCounter": "internal",
    }
    assert {model.__name__ for model in redsys().get_models()} == set(redsys().blueprint_stays) <= own
