"""Sales orders: the order a sales rep takes from a customer, delivered and invoiced later or on the spot. It keeps its
own order and asks Customers, Inventory, Price lists, Taxes and Invoicing by their operations."""

from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.meta import Category, Help, LiveAppConfig, Nav


class SalesOrderConfig(LiveAppConfig):
    name = "apps.sales_order"
    label = "sales_order"
    blueprint_stays = {"SalesOrder": "history", "SalesOrderLine": "history", "OrderCounter": "internal"}
    kind = "app"
    verbose_name = _("Sales orders")
    icon = "ion:document-text-outline"
    category = Category.SALES
    premium = False
    summary = _("Take your customers' orders by the box, at their price, and deliver and invoice them.")
    description = _(
        "Sales orders is for businesses that sell to other businesses through sales reps, such as a drinks or food "
        "distributor. The rep picks the customer, starts from what they usually order or repeats their last order with "
        "today's prices, and sets the boxes of each product: each customer gets the price of their group's price list "
        "and sees what they still owe. The order is saved to be delivered later, or delivered and invoiced on the spot, "
        "on credit with its due date or paid in cash or by transfer: the invoice is Invoicing's own, and Inventory lowers "
        "the stock when it is delivered. Products sold by weight are ordered by the box with an estimated amount and "
        "invoiced by the real kilos."
    )
    verticals = ["distribution"]
    requires = ["customer", "inventory", "pricing", "invoice"]
    default_auto_field = "django.db.models.BigAutoField"
    # «Fuera de línea» takes something offline: it is no line of an order, which changing one takes.
    assistant_synonyms = (("offline", "unpublish", "fuera de linea"),)
    # How an order's invoice is paid today, as the order says it (``sales_order.view`` of its locale).
    choices = {
        "payment_status": (
            ("due", pgettext_lazy("sales order payment", "Due")),
            ("overdue", pgettext_lazy("sales order payment", "Overdue")),
            ("paid", pgettext_lazy("sales order payment", "Paid")),
            ("cancelled", pgettext_lazy("sales order payment", "Cancelled")),
        )
    }
    permissions = {
        "sales_order.view": _("See the sales orders"),
        "sales_order.manage": _("Take, change, cancel, deliver and invoice sales orders"),
    }
    role_permissions = {
        "hub_owner": ["sales_order.*"],
        "hub_admin": ["sales_order.*"],
        "hub_manager": ["sales_order.*"],
        "hub_employee": ["sales_order.view", "sales_order.manage"],
    }
    navigation = [
        Nav("new", _("New order"), "ion:create-outline", "/sales_order/new", permission="sales_order.manage"),
        Nav("orders", _("Orders"), "ion:document-text-outline", "/sales_order/orders", permission="sales_order.view"),
    ]
    help = Help()
