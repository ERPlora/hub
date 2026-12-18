"""The business's WhatsApp number as erplora.com reports it."""

from django.db import models
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel


class Channel(UUIDModel):
    """The business's WhatsApp number as erplora.com reports it: one row per business, written only by what the SaaS
    says (its photo, and its answer when the Hub connects or disconnects the number).

    Each business keeps one row in its own database: the database holds it to one by the unique business column left
    from when the businesses shared these tables (``migrations/0005``), empty in every row the code writes since
    ``0011`` and ``0012``.
    """

    class Status(models.TextChoices):
        NOT_CONNECTED = "not_connected", pgettext_lazy("whatsapp channel", "Not connected")
        CONNECTED = "connected", pgettext_lazy("whatsapp channel", "Connected")
        RECONNECT_NEEDED = "reconnect_needed", pgettext_lazy("whatsapp channel", "Needs reconnecting")

    status = models.CharField(
        _("status"), max_length=20, choices=Status.choices, default=Status.NOT_CONNECTED
    )
    # The business's own number (E.164) and the name WhatsApp shows for it.
    phone_number = models.CharField(_("phone number"), max_length=16, blank=True)
    display_name = models.CharField(_("display name"), max_length=200, blank=True)
    # The SaaS's version of this state: an older push is ignored.
    version = models.BigIntegerField(_("version"), default=0)
    synced_at = models.DateTimeField(pgettext_lazy("whatsapp channel", "synced at"), null=True, blank=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)

    class Meta:
        verbose_name = _("WhatsApp channel")
        verbose_name_plural = _("WhatsApp channels")

    def __str__(self) -> str:
        return self.phone_number or str(self.get_status_display())
