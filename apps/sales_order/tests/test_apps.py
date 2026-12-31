"""Sales orders declares its module metadata, its permissions, what each role gets and its operations."""

from django.apps import apps
from live.meta import Category, Help, LiveAppConfig, module_configs, permissions_for_role
from live.operations import registry

from base.catalog.verticals import template_apps

PERMISSIONS = ["sales_order.view", "sales_order.manage"]


def sales_order():
    return apps.get_app_config("sales_order")


def test_it_is_a_sales_module_that_requires_customers_inventory_price_lists_and_invoicing():
    config = sales_order()
    assert isinstance(config, LiveAppConfig)
    assert (config.name, config.label, config.kind) == ("apps.sales_order", "sales_order", "app")
    assert config in module_configs()
    assert config.requires == ["customer", "inventory", "pricing", "invoice"]
    assert config.category is Category.SALES
    assert config.verticals == ["distribution"]
    assert config.premium is False
    assert config.listed is True
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    assert config.icon == "ion:document-text-outline"
    assert [(nav.id, str(nav.label), nav.icon, nav.path, nav.permission) for nav in config.navigation] == [
        ("new", "New order", "ion:create-outline", "/sales_order/new", "sales_order.manage"),
        ("orders", "Orders", "ion:document-text-outline", "/sales_order/orders", "sales_order.view"),
    ]


def test_its_help_is_ready():
    assert isinstance(sales_order().help, Help)


def test_a_distributor_is_born_with_sales_orders_customers_inventory_price_lists_invoicing_and_taxes():
    assert template_apps("distribution") == ["customer", "inventory", "invoice", "pricing", "sales_order", "tax"]


def test_every_role_takes_and_invoices_orders():
    config = sales_order()
    assert list(config.permissions) == PERMISSIONS
    assert set(config.role_permissions) == {"hub_owner", "hub_admin", "hub_manager", "hub_employee"}
    for role in ("hub_owner", "hub_admin", "hub_manager", "hub_employee"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role


def test_the_operations_of_the_app():
    operations = {name: op for name, op in registry.items() if name.startswith("sales_order.")}
    assert {name: (op.kind, op.permission) for name, op in operations.items()} == {
        "sales_order.order.list": ("query", "sales_order.view"),
        "sales_order.order.get": ("query", "sales_order.view"),
        "sales_order.order.check_pending": ("query", "sales_order.manage"),
        "sales_order.order.customers": ("query", "sales_order.view"),
        "sales_order.order.usual": ("query", "sales_order.view"),
        "sales_order.order.catalog": ("query", "sales_order.view"),
        "sales_order.order.prices": ("query", "sales_order.view"),
        "sales_order.order.find": ("query", "sales_order.view"),
        "sales_order.order.create": ("command", "sales_order.manage"),
        "sales_order.order.update": ("command", "sales_order.manage"),
        "sales_order.order.cancel": ("command", "sales_order.manage"),
        "sales_order.order.deliver": ("command", "sales_order.manage"),
        "sales_order.order.reassign": ("command", "sales_order.system"),
        "sales_order.order.forget_customer": ("command", "sales_order.system"),
    }
