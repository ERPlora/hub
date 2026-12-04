"""Models of Redsys. What belongs to Sales (the check, the sale, its refund) is kept by its id, and nothing of the
customer nor of their card is kept. Money is in the currency's minor unit."""

from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from base.models.access import ACTOR_MAX_LENGTH
from base.models.single_row import SingleRow

#: The lengths Redsys gives these data.
MERCHANT_CODE_LENGTH = 9
TERMINAL_LENGTH = 3
ORDER_NUMBER_LENGTH = 12
#: Room for a response (``0900``) and for an error code (``SIS0051``).
CODE_LENGTH = 16
#: As long as the title of a check of Sales.
TITLE_LENGTH = 120


class Environment(models.TextChoices):
    TEST = "test", pgettext_lazy("redsys environment", "Test")
    LIVE = "live", pgettext_lazy("redsys environment", "Live")


def _environment(**options) -> models.CharField:
    return models.CharField(pgettext_lazy("redsys", "environment"), max_length=4, choices=Environment.choices, **options)


def _merchant_code(**options) -> models.CharField:
    return models.CharField(_("merchant code"), max_length=MERCHANT_CODE_LENGTH, **options)


def _terminal(**options) -> models.CharField:
    return models.CharField(pgettext_lazy("redsys", "terminal"), max_length=TERMINAL_LENGTH, **options)


def _code(label) -> models.CharField:
    return models.CharField(label, max_length=CODE_LENGTH, blank=True, default="")


def _person(label) -> models.CharField:
    return models.CharField(label, max_length=ACTOR_MAX_LENGTH, blank=True, default="")


class Settings(SingleRow):
    """The details of the terminal the business's bank gave it; without its row, the factory values apply."""

    merchant_code = _merchant_code(blank=True, default="")
    terminal = _terminal(blank=True, default="")
    # The signing key sealed with the server's, never the key.
    key_token = models.TextField(_("sealed key"), blank=True, default="", editable=False)
    environment = _environment(default=Environment.TEST)
    table_payments = models.BooleanField(_("pay the check from the table"), default=False)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    updated_by = _person(_("updated by"))

    class Meta(SingleRow.Meta):
        verbose_name = _("Redsys settings")
        verbose_name_plural = _("Redsys settings")

    def __str__(self) -> str:
        return str(self._meta.verbose_name)


class Payment(UUIDModel):
    """An attempt to pay a table's check. Its id is the key of its attempt to charge in Sales."""

    class Status(models.TextChoices):
        UNCONFIRMED = "unconfirmed", pgettext_lazy("redsys payment", "Unconfirmed")
        PAID = "paid", pgettext_lazy("redsys payment", "Paid")
        NOT_PAID = "not_paid", pgettext_lazy("redsys payment", "Not paid")
        REFUND_PENDING = "refund_pending", pgettext_lazy("redsys payment", "Refund pending")
        REFUNDED = "refunded", pgettext_lazy("redsys payment", "Returned")
        PARTLY_REFUNDED = "partly_refunded", pgettext_lazy("redsys payment", "Partly returned")
        TEST = "test", pgettext_lazy("redsys payment", "Test payment")

    order_id = models.UUIDField(pgettext_lazy("redsys", "check"))
    title = models.CharField(pgettext_lazy("redsys", "title of the check"), max_length=TITLE_LENGTH, blank=True)
    # As the page showed them, each with its id in Sales.
    lines = models.JSONField(pgettext_lazy("redsys", "lines"), default=list, blank=True)
    amount = models.PositiveBigIntegerField(_("amount"))
    order_number = models.CharField(_("order number"), max_length=ORDER_NUMBER_LENGTH, unique=True)
    environment = _environment()
    # Those it was started with: the settings may change before Redsys's notice comes.
    merchant_code = _merchant_code()
    terminal = _terminal()
    status = models.CharField(_("status"), max_length=16, choices=Status.choices, default=Status.UNCONFIRMED)
    response_code = _code(_("response code"))
    authorization_code = _code(_("authorisation code"))
    # The date and time Redsys's notice says.
    answered_at = models.DateTimeField(pgettext_lazy("redsys", "answered at"), null=True, blank=True)
    sale_id = models.UUIDField(pgettext_lazy("redsys", "sale"), null=True, blank=True, db_index=True)
    receipt_pending = models.BooleanField(_("receipt to print"), default=False)
    decided_by = _person(_("decided by"))
    decided_at = models.DateTimeField(_("decided at"), null=True, blank=True)
    created_at = models.DateTimeField(pgettext_lazy("redsys", "started at"), default=timezone.now)

    class Meta:
        verbose_name = _("online payment")
        verbose_name_plural = _("online payments")
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["-created_at", "-id"], name="redsys_payment_created_idx")]

    def __str__(self) -> str:
        return self.order_number


class Refund(UUIDModel):
    """Money of a payment to give back to the card it came from."""

    class Reason(models.TextChoices):
        REJECTED = "rejected", pgettext_lazy("redsys refund", "Sales did not charge it")
        REFUNDED = "refunded", pgettext_lazy("redsys refund", "Sale refunded")
        VOIDED = "voided", pgettext_lazy("redsys refund", "Sale voided")

    class Status(models.TextChoices):
        PENDING = "pending", pgettext_lazy("redsys refund", "Pending")
        SENDING = "sending", pgettext_lazy("redsys refund", "Asking Redsys for it")
        DONE = "done", pgettext_lazy("redsys refund", "Done")
        FAILED = "failed", pgettext_lazy("redsys refund", "Not done")

    payment = models.ForeignKey(
        Payment, on_delete=models.PROTECT, related_name="refunds", verbose_name=_("online payment")
    )
    amount = models.PositiveBigIntegerField(_("amount"))
    reason = models.CharField(_("reason"), max_length=8, choices=Reason.choices)
    # Unique, so that the same notice of Sales gives the money back once.
    sale_refund_id = models.UUIDField(_("refund of the sale"), null=True, blank=True, unique=True)
    status = models.CharField(_("status"), max_length=8, choices=Status.choices, default=Status.PENDING)
    # Empty when Redsys did not answer.
    response_code = _code(_("response code"))
    created_at = models.DateTimeField(pgettext_lazy("redsys", "asked for at"), default=timezone.now)
    sent_at = models.DateTimeField(pgettext_lazy("redsys", "sent at"), null=True, blank=True)
    resolved_by = _person(_("resolved by"))
    resolved_at = models.DateTimeField(_("resolved at"), null=True, blank=True)

    class Meta:
        verbose_name = _("online payment refund")
        verbose_name_plural = _("online payment refunds")
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.payment} {self.amount}"


class OrderCounter(SingleRow):
    """The last order number given; the next one raises it with ``UPDATE … RETURNING``."""

    last = models.PositiveIntegerField(_("last number"), default=0)

    class Meta(SingleRow.Meta):
        verbose_name = _("order counter")
        verbose_name_plural = _("order counters")

    def __str__(self) -> str:
        return str(self.last)
