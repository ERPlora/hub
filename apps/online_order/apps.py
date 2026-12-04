"""Online orders: the customer at a table orders from their phone with the table's QR, and the order reaches the
table's check and the kitchen. Each table has its own code, the one its QR carries."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy
from live.meta import BellCounter, Category, LiveAppConfig, Nav

from apps.online_order.events import ORDER_EVENTS


class OnlineOrderConfig(LiveAppConfig):
    name = "apps.online_order"
    label = "online_order"
    blueprint_stays = {
        "TableCode": "outside",
        "Order": "history",
        "OrderLine": "history",
        "Settings": "settings",
        "DeliveryZone": "settings",
        "DeliveryPostalCode": "settings",
    }
    kind = "app"
    verbose_name = _("Online orders")
    icon = "ion:qr-code-outline"
    category = Category.RESTAURANT
    premium = False
    # The public store's texts, which register_apps writes to shared.app.
    summary = _("Let customers order from their table by scanning its QR, straight to the check and the kitchen.")
    description = _(
        "Online orders gives each table its own QR. The customer scans it with their phone, sees the menu and orders "
        "without an account or an app, and the order goes into the table's check and on to the kitchen; the first "
        "order of a table without a check waits for an employee to accept it. Payment stays at the POS. If a QR "
        "should stop working, regenerate it and print the new one."
    )
    # In no vertical's template: a restaurant turns it on itself when it wants its customers to order alone.
    verticals = []
    # Out of the store until the customer can order: a printed QR must not open a page that does not exist yet.
    listed = False
    # The tables and the menu, read by Tables' and Inventory's operations, the table's check of Sales that an order
    # goes into, the opening hours of Schedules, and the card in Customers of who orders ahead for pickup. Modifiers
    # and Menus and combos add to the menu when they are on.
    requires = ["table", "customer", "inventory", "sale", "schedule"]
    default_auto_field = "django.db.models.BigAutoField"
    # A zone «de reparto» is a delivery zone, never one of the floor plan: both are «una zona».
    assistant_synonyms = (("delivery", "de reparto"),)
    permissions = {
        "online_order.view_qr_code": _("See the tables' QR codes"),
        "online_order.change_qr_code": _("Regenerate the tables' QR codes"),
        "online_order.view_order": _("See the tables' orders"),
        "online_order.change_order": _("Accept or reject the tables' orders"),
        "online_order.manage_settings": _("Change the online orders settings"),
        "online_order.public": _("Open a table's ordering page"),
    }
    # The page base's public door serves without a session at /p/<slug>/order/<code>: whoever opens it holds
    # ``online_order.public`` and nothing else.
    public_pages = {"order": "online_order.public"}
    # Keys are the customer roles as the SaaS sends them (``hub_`` prefix included).
    role_permissions = {
        "hub_owner": ["online_order.*"],
        "hub_admin": ["online_order.*"],
        "hub_manager": [
            "online_order.view_qr_code",
            "online_order.change_qr_code",
            "online_order.view_order",
            "online_order.change_order",
        ],
        "hub_employee": ["online_order.view_order", "online_order.change_order"],
    }
    # Its one tab says «QR codes», not «table»: the assistant ranks an app's tools by the words of its menu too, and
    # «table» would bring these before Sales' and Tables' when a person speaks of a table.
    navigation = [
        Nav("qr_codes", _("QR codes"), "ion:qr-code-outline", "/online_order/qr-codes", permission="online_order.view_qr_code"),
        # «Orders», not «Orders to accept»: «accept» in the menu took the turn of Appointments' and Sales' tools.
        Nav("orders", _("Orders"), "ion:receipt-outline", "/online_order/orders", permission="online_order.view_order"),
        Nav(
            "settings", _("Settings"), "ion:settings-outline", "/online_order/settings",
            permission="online_order.manage_settings",
        ),
    ]
    # The bell counts the orders waiting for the staff, leading to them.
    bell = [
        BellCounter(
            key="to_accept",
            operation="online_order.order.count_pending",
            route="/online_order/orders",
            label=_("Orders to accept"),
            icon="ion:receipt-outline",
            permission="online_order.view_order",
            refresh_on=ORDER_EVENTS,
            severity="warning",
            title=ngettext_lazy("%(count)d order to accept", "%(count)d orders to accept", "count"),
            body=ngettext_lazy(
                "An order from a table without an open check, or ordered ahead, is waiting: accept it or reject it.",
                "Orders from tables without an open check, or ordered ahead, are waiting: accept them or reject them.",
                "count",
            ),
            action_label=_("See the orders"),
        )
    ]
