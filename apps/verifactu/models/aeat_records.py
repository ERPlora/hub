"""The last photo of what the AEAT holds (replaced by each query)."""

from django.db import models
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from apps.verifactu.models.config import FINGERPRINT_LENGTH, NIF_MAX_LENGTH, NUMBER_MAX_LENGTH, Environment


class AeatRecord(UUIDModel):
    """A record as the AEAT's last query returned it."""

    issuer_nif = models.CharField(_("issuer tax ID"), max_length=NIF_MAX_LENGTH)
    environment = models.CharField(
        _("environment"), max_length=10, choices=Environment.choices
    )
    invoice_number = models.CharField(_("invoice number"), max_length=NUMBER_MAX_LENGTH)
    issue_date = models.DateField(pgettext_lazy("verifactu record", "issue date"), null=True, blank=True)
    fingerprint = models.CharField(
        _("fingerprint"), max_length=FINGERPRINT_LENGTH, blank=True
    )
    state = models.CharField(_("status"), max_length=40, blank=True)
    csv = models.CharField(_("CSV"), max_length=64, blank=True)
    generated_on = models.DateTimeField(_("generated on"), null=True, blank=True)
    queried_at = models.DateTimeField(_("queried at"), default=timezone.now)

    class Meta:
        verbose_name = _("record at the AEAT")
        verbose_name_plural = _("records at the AEAT")
        ordering = ["-generated_on", "-id"]

    def __str__(self) -> str:
        return f"{self.invoice_number} ({self.issuer_nif})"
