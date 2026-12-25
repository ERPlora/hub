"""Online orders declares its module metadata, its permissions, what each role gets and its operations."""

from django.apps import apps
from live.meta import Category, Help, LiveAppConfig, module_configs, permissions_for_role
from live.operations import INTERNAL, registry

PERMISSIONS = [
    "online_order.view_qr_code",
    "online_order.change_qr_code",
    "online_order.view_order",
    "online_order.change_order",
    "online_order.manage_settings",
    "online_order.public",
]
#: Whoever serves the tables sees their orders and accepts or rejects them.
ORDERS = {"online_order.view_order", "online_order.change_order"}
#: What the manager holds: the codes and the orders, never the public page's permission, which only the owner and the
#: admin hold.
MANAGER = {"online_order.view_qr_code", "online_order.change_qr_code"} | ORDERS


def online_order():
    return apps.get_app_config("online_order")


def test_online_order_is_a_restaurant_module_that_requires_tables_customers_inventory_sales_and_schedules():
    config = online_order()
    assert isinstance(config, LiveAppConfig)
    assert (config.name, config.label, config.kind) == ("apps.online_order", "online_order", "app")
    assert config in module_configs()
    # It reads Tables' operations and the menu by Inventory's, puts an order into the table's check of Sales, asks
    # Schedules whether the business is open and finds or creates in Customers who orders ahead for pickup.
    assert config.requires == ["table", "customer", "inventory", "sale", "schedule"]
    assert config.category is Category.RESTAURANT
    # Never turned on by a template (a vertical lists only what every hub of it turns on).
    assert config.verticals == []
    assert config.premium is False
    assert config.listed is True
    assert 0 < len(str(config.summary)) <= 120
    assert str(config.description)
    # The tables' QR codes, the orders waiting and the settings, each for whoever may see them.
    assert [(nav.id, str(nav.label), nav.icon, nav.path, nav.permission) for nav in config.navigation] == [
        ("qr_codes", "QR codes", "ion:qr-code-outline", "/online_order/qr-codes", "online_order.view_qr_code"),
        ("orders", "Orders", "ion:receipt-outline", "/online_order/orders", "online_order.view_order"),
        ("settings", "Settings", "ion:settings-outline", "/online_order/settings", "online_order.manage_settings"),
    ]


def test_its_help_is_ready():
    assert isinstance(online_order().help, Help)


def test_permissions_and_roles():
    config = online_order()
    assert list(config.permissions) == PERMISSIONS
    assert set(config.role_permissions) == {"hub_owner", "hub_admin", "hub_manager", "hub_employee"}
    for role in ("hub_owner", "hub_admin"):
        assert permissions_for_role([config], role) == set(PERMISSIONS), role
    assert permissions_for_role([config], "hub_manager") == MANAGER
    assert permissions_for_role([config], "hub_employee") == ORDERS


def test_the_operations_of_the_app():
    operations = {name: op for name, op in registry.items() if name.startswith("online_order.")}
    assert {name: (op.kind, op.permission) for name, op in operations.items()} == {
        "online_order.qr_code.list": ("query", "online_order.view_qr_code"),
        "online_order.qr_code.regenerate": ("command", "online_order.change_qr_code"),
        "online_order.qr_code.table": ("query", "online_order.change_qr_code"),
        "online_order.qr_code.pdf": ("query", "online_order.view_qr_code"),
        "online_order.qr_code.cards": ("query", "online_order.view_qr_code"),
        "online_order.qr_code.print": ("command", "online_order.view_qr_code"),
        "online_order.public.menu": ("query", "online_order.public"),
        "online_order.public.options": ("query", "online_order.public"),
        "online_order.public.send": ("command", "online_order.public"),
        "online_order.public.cancel": ("command", "online_order.public"),
        "online_order.public.orders": ("query", "online_order.public"),
        "online_order.public.check": ("query", "online_order.public"),
        "online_order.public.pay": ("command", "online_order.public"),
        "online_order.public.payment": ("query", "online_order.public"),
        "online_order.public.quote": ("query", "online_order.public"),
        "online_order.order.list": ("query", "online_order.view_order"),
        "online_order.order.get": ("query", "online_order.view_order"),
        "online_order.order.count_pending": ("query", "online_order.view_order"),
        "online_order.order.waiting_tables": ("query", "online_order.view_order"),
        "online_order.order.accept": ("command", "online_order.change_order"),
        "online_order.order.reject": ("command", "online_order.change_order"),
        "online_order.settings.get": ("query", "online_order.manage_settings"),
        "online_order.settings.update": ("command", "online_order.manage_settings"),
        "online_order.pickup.cards": ("query", "online_order.manage_settings"),
        "online_order.pickup.qr": ("query", "online_order.manage_settings"),
        "online_order.delivery_zone.list": ("query", "online_order.manage_settings"),
        "online_order.delivery_zone.get": ("query", "online_order.manage_settings"),
        "online_order.delivery_zone.create": ("command", "online_order.manage_settings"),
        "online_order.delivery_zone.update": ("command", "online_order.manage_settings"),
        "online_order.delivery_zone.delete": ("command", "online_order.manage_settings"),
        # Its reactions to Customers' merge and erasure: the system's alone.
        "online_order.customer.reassign": ("command", "online_order.system"),
        "online_order.customer.erase": ("command", "online_order.system"),
    }
    # Both are assistant tools; regenerating cannot be undone, so its card asks to type the confirmation.
    assert operations["online_order.qr_code.list"].ai_spec().risk == "normal"
    assert operations["online_order.qr_code.pdf"].ai_spec().risk == "normal"
    assert operations["online_order.qr_code.regenerate"].ai_spec().risk == "high"
    # The read of the table said, as regenerating finds it, only names it on the card and checks it before the card.
    assert operations["online_order.qr_code.table"].ai is INTERNAL
    # The table's page reads, its order and the orders it sent are the customer's, not the team's assistant's tools.
    assert not any(operations[f"online_order.public.{name}"].ai for name in ("menu", "options", "send", "orders", "check", "pay", "payment"))
    # The staff reads and decides on the orders with the assistant too; the count is the bell's, and the read of one
    # order names it on the assistant's card.
    assert [operations[f"online_order.order.{name}"].ai_spec().risk for name in ("list", "accept", "reject")] == [
        "normal"
    ] * 3
    assert not any(operations[f"online_order.order.{name}"].ai for name in ("count_pending", "get"))
    assert not any(operations[f"online_order.customer.{name}"].ai for name in ("reassign", "erase"))
    # Whoever runs the business reads and changes the settings with the assistant too.
    assert [operations[f"online_order.settings.{name}"].ai_spec().risk for name in ("get", "update")] == ["normal"] * 2
    # And the delivery zones: a zone deleted is made again as it was.
    assert [
        operations[f"online_order.delivery_zone.{name}"].ai_spec().risk for name in ("list", "create", "update", "delete")
    ] == ["normal"] * 4
    # Reading one zone by its id names it on the assistant's card; the list is what answers a person.
    assert not operations["online_order.delivery_zone.get"].ai


def test_its_table_page_is_served_by_base_s_public_door():
    assert online_order().public_pages == {"order": "online_order.public"}


def test_the_assistant_is_told_an_order_ahead_is_rejected_too():
    assert registry.get("online_order.order.reject").ai["description"] == (
        "Rejects an online order that waits for the staff, one a table's customer sent from their phone or one ordered "
        "ahead for pickup or delivery (find it with online_order.order.list): nothing of it goes into a check nor to the "
        "kitchen. It cannot be undone."
    )
