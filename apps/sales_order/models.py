"""Models of Sales orders: an order of a customer with its lines, and the counter that numbers the orders of a year.

The order keeps its customer, its products and its invoice by their ids in their own apps, never a foreign key across
apps. Money is in cents of the business's currency, without VAT on the lines; quantities have three decimals, like
Inventory's.
"""

from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from base.attempts import Attempted

QUANTITY = {"max_digits": 15, "decimal_places": 3}
PERCENT = {"max_digits": 5, "decimal_places": 2}


class SalesOrder(Attempted, UUIDModel):
    class Status(models.TextChoices):
        # With their own context: other apps translate the same words for other things («Cancelada»).
        PENDING = "pending", pgettext_lazy("sales order status", "Pending delivery")
        INVOICED = "invoiced", pgettext_lazy("sales order status", "Invoiced")
        CANCELLED = "cancelled", pgettext_lazy("sales order status", "Cancelled")

    class Payment(models.TextChoices):
        CREDIT = "credit", _("On credit")
        CASH = "cash", _("Cash")
        TRANSFER = "transfer", _("Bank transfer")

    number = models.CharField(_("number"), max_length=20)
    # The customer's card in Customers, by its id; its name is copied so the list finds and shows it.
    customer_id = models.UUIDField(_("customer"))
    customer_name = models.CharField(_("customer name"), max_length=255)
    status = models.CharField(_("status"), max_length=10, choices=Status.choices, default=Status.PENDING)
    delivery_date = models.DateField(_("delivery"))
    note = models.TextField(_("note"), blank=True, default="")
    # Who took it (the sales rep): their username and the name their colleagues know them by.
    taken_by = models.CharField(_("taken by"), max_length=150, blank=True, default="")
    taken_by_name = models.CharField(_("sales rep"), max_length=255, blank=True, default="")
    base_amount = models.BigIntegerField(_("total without VAT"), default=0)
    tax_amount = models.BigIntegerField(_("VAT"), default=0)
    total_amount = models.BigIntegerField(_("total"), default=0)
    # A line sold by weight still waits for its real kilos: the amounts are an estimate.
    estimated = models.BooleanField(_("estimated"), default=False)
    # The invoice Invoicing issued when it was delivered, by its id and its number.
    invoice_id = models.UUIDField(_("invoice"), null=True, blank=True)
    invoice_number = models.CharField(_("invoice number"), max_length=40, blank=True, default="")
    payment = models.CharField(
        pgettext_lazy("sales order", "payment"), max_length=10, choices=Payment.choices, blank=True, default=""
    )
    due_date = models.DateField(pgettext_lazy("sales order", "due date"), null=True, blank=True)
    delivered_at = models.DateTimeField(_("delivered at"), null=True, blank=True)
    created_at = models.DateTimeField(_("date"), default=timezone.now)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    # Goes up with each change of its lines, its delivery or its note: a delivery from a screen that read another refuses.
    version = models.PositiveIntegerField(_("version"), default=1, db_default=1)

    class Meta:
        verbose_name = _("sales order")
        verbose_name_plural = _("sales orders")
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["-created_at", "-id"], name="sales_order_recent_idx"),
            models.Index(fields=["customer_id", "-created_at"], name="sales_order_customer_idx"),
        ]
        constraints = [models.UniqueConstraint(fields=["number"], name="sales_order_number_unique")]

    def __str__(self) -> str:
        return self.number


class SalesOrderLine(UUIDModel):
    order = models.ForeignKey(
        SalesOrder, on_delete=models.CASCADE, related_name="lines", verbose_name=pgettext_lazy("sales order", "order")
    )
    position = models.PositiveIntegerField(_("position"))
    # The product of Inventory, by its id, with what the order shows of it copied when it was taken.
    product_id = models.UUIDField(_("product"))
    name = models.CharField(_("product name"), max_length=200)
    sku = models.CharField(_("SKU"), max_length=64, blank=True, default="")
    unit = models.CharField(_("unit"), max_length=8)
    boxes = models.PositiveIntegerField(_("boxes"))
    # Sold by weight: the price is per kilo, a box weighs about ``box_weight`` and ``kilos`` are the real ones.
    weighed = models.BooleanField(_("sold by weight"), default=False)
    box_weight = models.DecimalField(_("approximate weight per box"), null=True, blank=True, **QUANTITY)
    kilos = models.DecimalField(_("real kilos"), null=True, blank=True, **QUANTITY)
    # Without VAT, per ``price_quantity`` boxes, or per kilo of a line sold by weight, before its discount.
    unit_price = models.BigIntegerField(_("price"))
    # The boxes the price is for, as the product is priced (a hundred screws): one box, or a kilo, for most.
    price_quantity = models.DecimalField(_("price quantity"), default=1, db_default=1, **QUANTITY)
    discount = models.DecimalField(_("discount"), default=0, **PERCENT)
    # The name of the Price lists rule the discount comes from; empty when it was typed or there is none.
    rule = models.CharField(_("discount rule"), max_length=200, blank=True, default="", db_default="")
    # The discount was typed in the line, also a 0: it stays when the order is changed, over any rule.
    discount_typed = models.BooleanField(_("typed discount"), default=False, db_default=False)
    tax_category_key = models.CharField(_("tax category"), max_length=64)
    # The VAT and, apart, the equivalence surcharge its tax category adds on top (21 and 5.2, never a combined 26.2).
    tax_rate = models.DecimalField(_("VAT"), **PERCENT)
    surcharge_rate = models.DecimalField(_("equivalence surcharge"), default=0, db_default=0, **PERCENT)
    # Without VAT, after the discount; an estimate while a line sold by weight waits for its kilos.
    amount = models.BigIntegerField(_("amount"))

    class Meta:
        verbose_name = _("line")
        verbose_name_plural = _("lines")
        ordering = ["position", "id"]
        constraints = [
            models.UniqueConstraint(fields=["order", "product_id"], name="sales_order_line_product_unique"),
            models.CheckConstraint(condition=Q(boxes__gt=0), name="sales_order_line_boxes_positive"),
            models.CheckConstraint(condition=Q(price_quantity__gt=0), name="sales_order_line_price_quantity_positive"),
            models.CheckConstraint(condition=Q(kilos__gt=0), name="sales_order_line_kilos_positive"),
            models.CheckConstraint(
                condition=Q(discount__gte=0, discount__lte=100), name="sales_order_line_discount_range"
            ),
        ]

    def __str__(self) -> str:
        return self.name


class OrderCounter(UUIDModel):
    """The last number given to an order of ``year``: raised with ``UPDATE … RETURNING``, never a sequence."""

    year = models.PositiveIntegerField(_("year"))
    last = models.PositiveIntegerField(_("last number"), default=0)

    class Meta:
        verbose_name = _("order counter")
        verbose_name_plural = _("order counters")
        constraints = [models.UniqueConstraint(fields=["year"], name="sales_order_counter_year_unique")]

    def __str__(self) -> str:
        return f"{self.year}: {self.last}"
