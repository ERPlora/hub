"""The log of the emails of a sale's receipt. Sending one changes nothing of the sale."""

from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from apps.invoice.models_email import ADDRESS_MAX_LENGTH, InvoiceEmail
from apps.sale.models.fields import _actor
from apps.sale.models.sales import Sale

#: The same steps as an invoice's email.
Status = InvoiceEmail.Status


class ReceiptEmail(UUIDModel):
    """One email of a sale's receipt: to whom, as the original or a copy, when and how it ended."""

    Status = Status

    sale = models.ForeignKey(Sale, on_delete=models.PROTECT, related_name="emails", verbose_name=_("sale"))
    # Empty once the personal data of the sale's customer is erased.
    to_address = models.EmailField(pgettext_lazy("receipt email", "to"), max_length=ADDRESS_MAX_LENGTH, blank=True)
    duplicate = models.BooleanField(pgettext_lazy("receipt email", "sent as a copy"), default=True)
    status = models.CharField(
        pgettext_lazy("receipt email", "status"), max_length=8, choices=Status.choices, default=Status.QUEUED
    )
    status_at = models.DateTimeField(pgettext_lazy("receipt email", "status since"), default=timezone.now)
    sent_at = models.DateTimeField(pgettext_lazy("receipt email", "sent at"), null=True, blank=True)
    # Why it was not sent; empty otherwise.
    error_code = models.CharField(pgettext_lazy("receipt email", "error code"), max_length=60, blank=True)
    # The caller's own key of the request: asking again with it sends nothing more.
    attempt_key = models.CharField(
        pgettext_lazy("receipt email", "request key"), max_length=128, null=True, blank=True, unique=True
    )
    requested_at = models.DateTimeField(pgettext_lazy("receipt email", "requested at"), default=timezone.now)
    requested_by = _actor(pgettext_lazy("receipt email", "requested by"))
    # The business's own address it leaves from, kept by another app (``base.business_mail``); empty: ERPlora's.
    # ``db_default``: a process still on the previous code logs emails without it.
    send_from = models.EmailField(
        pgettext_lazy("receipt email", "sent from"), max_length=ADDRESS_MAX_LENGTH, blank=True, default="", db_default=""
    )

    class Meta:
        verbose_name = _("email of a receipt")
        verbose_name_plural = _("emails of receipts")
        ordering = ["-requested_at", "-id"]
        indexes = [
            # What the worker looks for every few minutes.
            models.Index(
                fields=["status_at"], condition=Q(status__in=("queued", "sending")), name="sale_receipt_email_on_way_idx"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.status} {self.id}"
