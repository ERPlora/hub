"""Quotes: what the business offers a customer before invoicing it. Not a fiscal document: a quote spends no number of
an invoice series and VeriFactu never sees it.

- ``QuoteSeries`` numbers the quotes of one year: its counter is raised with ``UPDATE … RETURNING`` in the transaction
  of the quote (never a sequence). Its prefix and format are the business's choice and may change at any time; a new
  year's counter is born with the latest ones.
- ``Quote`` keeps the customer's name (and the card it was taken from, if any), its free lines and its money squared;
  it is born a draft, becomes pending once sent and is changed only while a draft or pending. Expired is not a status:
  a pending quote past its validity reads as expired. It keeps the invoices issued from it, one or several when it is
  invoiced in parts: the link lives here because an issued invoice never changes.
- ``QuoteLine`` is a row of its table: an item, its money squared (base + tax = total), how much of it its invoices
  took and the product or service it came from, or a section or a note, only its text (``line_kinds``). The free blocks around the table are a list on the
  quote.
- ``QuoteLineInvoicing`` is how much of an item one invoice took, so that rectifying that invoice whole gives it back.
"""

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import F, Q
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from apps.invoice.line_kinds import QUOTE_FIGURES, figures_only_on_items, kind_field
from apps.invoice.models_audited import ACTOR_MAX_LENGTH, Audited
from base.attempts import Attempted
from apps.invoice.models_template import Templated

PREFIX_MAX_LENGTH = 20
FORMAT_MAX_LENGTH = 60
NUMBER_MAX_LENGTH = 60
NAME_MAX_LENGTH = 120
DEFAULT_PREFIX = "PRE"


class QuoteSeries(UUIDModel):
    year = models.PositiveSmallIntegerField(
        _("year"), unique=True, validators=[MinValueValidator(2000), MaxValueValidator(2999)]
    )
    prefix = models.CharField(_("prefix"), max_length=PREFIX_MAX_LENGTH, default=DEFAULT_PREFIX)
    # Empty = the invoice series' ``{prefix}-{year}-{seq:06d}``.
    format = models.CharField(_("number format"), max_length=FORMAT_MAX_LENGTH, blank=True)
    # The last number given; the next quote takes current_number + 1.
    current_number = models.IntegerField(_("current number"), default=0)
    updated_at = models.DateTimeField(pgettext_lazy("invoice", "updated at"), auto_now=True)
    updated_by = models.CharField(pgettext_lazy("invoice", "updated by"), max_length=ACTOR_MAX_LENGTH, blank=True)

    class Meta:
        verbose_name = _("quote numbering")
        verbose_name_plural = _("quote numbering")
        ordering = ["-year"]
        constraints = [
            models.CheckConstraint(condition=Q(current_number__gte=0), name="invoice_quote_series_counter_positive"),
            models.CheckConstraint(condition=Q(year__gte=2000, year__lte=2999), name="invoice_quote_series_year_range"),
        ]

    def __str__(self) -> str:
        return f"{self.prefix} {self.year}"


class Quote(Attempted, Templated, Audited):
    class Status(models.TextChoices):
        DRAFT = "draft", pgettext_lazy("quote status", "Draft")
        PENDING = "pending", pgettext_lazy("quote status", "Pending")
        ACCEPTED = "accepted", pgettext_lazy("quote status", "Accepted")
        REJECTED = "rejected", pgettext_lazy("quote status", "Rejected")
        PARTIALLY_INVOICED = "partially_invoiced", pgettext_lazy("quote status", "Partially invoiced")
        INVOICED = "invoiced", pgettext_lazy("quote status", "Invoiced")

    series = models.ForeignKey(
        QuoteSeries, on_delete=models.PROTECT, related_name="quotes", verbose_name=_("series")
    )
    sequence = models.PositiveIntegerField(_("sequence"))
    number = models.CharField(_("number"), max_length=NUMBER_MAX_LENGTH, unique=True)
    date = models.DateField(pgettext_lazy("quote", "date"))
    valid_until = models.DateField(pgettext_lazy("quote", "valid until"))
    # The card the name was taken from: a quote is not kept by law, so deleting the card leaves its name alone.
    customer = models.ForeignKey(
        "customer.Customer",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name=_("customer"),
    )
    customer_name = models.CharField(_("customer name"), max_length=NAME_MAX_LENGTH)
    customer_contact = models.CharField(_("attention of"), max_length=NAME_MAX_LENGTH, blank=True, db_default="")
    blocks = models.JSONField(_("blocks"), default=list, blank=True, db_default=[])
    notes = models.TextField(_("notes"), blank=True)
    base_amount = models.BigIntegerField(_("taxable base"))
    tax_amount = models.BigIntegerField(_("tax"))
    total_amount = models.BigIntegerField(_("total"))
    currency = models.CharField(_("currency"), max_length=3)
    status = models.CharField(
        pgettext_lazy("quote", "status"), max_length=20, choices=Status.choices, default=Status.DRAFT
    )
    invoices = models.ManyToManyField(
        "invoice.Invoice", blank=True, related_name="quotes", verbose_name=_("invoices")
    )
    # When and by whom it was accepted or rejected.
    decided_at = models.DateTimeField(pgettext_lazy("quote", "answered at"), null=True, blank=True)
    decided_by = models.CharField(pgettext_lazy("quote", "answered by"), max_length=ACTOR_MAX_LENGTH, blank=True)

    class Meta:
        verbose_name = _("quote")
        verbose_name_plural = _("quotes")
        ordering = ["-date", "-sequence", "-id"]
        indexes = [models.Index(fields=["-date", "-sequence"], name="invoice_quote_recent_idx")]
        constraints = [
            models.UniqueConstraint(fields=["series", "sequence"], name="invoice_quote_sequence_in_series"),
            models.CheckConstraint(
                condition=Q(total_amount=F("base_amount") + F("tax_amount")), name="invoice_quote_squares"
            ),
            models.CheckConstraint(condition=Q(valid_until__gte=F("date")), name="invoice_quote_valid_after_date"),
        ]

    def __str__(self) -> str:
        return self.number


#: A quote's status as the lists show it: its own, or expired once a pending quote's validity has passed.
SHOWN_STATUSES = (*Quote.Status.choices, ("expired", pgettext_lazy("quote status", "Expired")))


class QuoteLine(UUIDModel):
    quote = models.ForeignKey(Quote, on_delete=models.CASCADE, related_name="lines", verbose_name=_("quote"))
    position = models.PositiveIntegerField(_("position"))
    kind = kind_field()
    description = models.CharField(_("description"), max_length=255)
    quantity = models.DecimalField(_("quantity"), max_digits=15, decimal_places=3)
    # The unit price WITHOUT the tax, in cents with two decimals, as an invoice line's.
    unit_price = models.DecimalField(_("unit price"), max_digits=20, decimal_places=2)
    tax_rate = models.DecimalField(_("rate (%)"), max_digits=6, decimal_places=2)
    base_amount = models.BigIntegerField(_("base"))
    tax_amount = models.BigIntegerField(_("tax"))
    total_amount = models.BigIntegerField(_("total"))
    # What the invoices of the quote took of an item; more than its quantity when one invoiced more.
    invoiced_quantity = models.DecimalField(
        _("quantity invoiced"), max_digits=15, decimal_places=3, default=0, db_default=0
    )
    # The catalogue's product or service an item came from and the tax category that priced it, as an invoice line keeps
    # them: kept as they were saved, also once the product or the service is gone.
    tax_category_key = models.CharField(_("tax category"), max_length=80, blank=True, default="", db_default="")
    product_id = models.UUIDField(_("product"), null=True, blank=True)
    service_id = models.UUIDField(_("service"), null=True, blank=True)

    class Meta:
        verbose_name = _("quote line")
        verbose_name_plural = _("quote lines")
        ordering = ["position", "id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(total_amount=F("base_amount") + F("tax_amount")), name="invoice_quote_line_squares"
            ),
            models.CheckConstraint(condition=Q(unit_price__gte=0), name="invoice_quote_line_price_not_negative"),
            figures_only_on_items("invoice_quote_line_figures_only_on_items", QUOTE_FIGURES),
        ]

    def __str__(self) -> str:
        return f"{self.quantity} × {self.description}"


class QuoteLineInvoicing(UUIDModel):
    line = models.ForeignKey(QuoteLine, on_delete=models.CASCADE, related_name="invoicings", verbose_name=_("quote line"))
    invoice = models.ForeignKey(
        "invoice.Invoice", on_delete=models.CASCADE, related_name="+", verbose_name=_("invoice")
    )
    quantity = models.DecimalField(_("quantity"), max_digits=15, decimal_places=3)

    class Meta:
        verbose_name = _("quantity invoiced of a quote line")
        verbose_name_plural = _("quantities invoiced of quote lines")
        constraints = [
            models.UniqueConstraint(fields=["line", "invoice"], name="invoice_quote_line_invoiced_once_by_an_invoice"),
        ]

    def __str__(self) -> str:
        return f"{self.quantity} × {self.line.description}"
