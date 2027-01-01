"""The inbox's own settings."""

from django.db import models
from django.utils.translation import gettext_lazy as _
from live.models import UUIDModel

from base.models.access import ACTOR_MAX_LENGTH


class Settings(UUIDModel):
    """The inbox's settings: one row per business at most; without it, the factory values apply."""

    singleton = models.BooleanField(_("single row"), default=True, editable=False)
    sign_messages = models.BooleanField(_("sign messages with the name of whoever writes them"), default=False)
    # The agent answers what the customers write; off, only people do.
    auto_reply = models.BooleanField(_("answer by itself"), default=True, db_default=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    updated_by = models.CharField(_("updated by"), max_length=ACTOR_MAX_LENGTH, blank=True)

    class Meta:
        verbose_name = _("WhatsApp inbox settings")
        verbose_name_plural = _("WhatsApp inbox settings")
        constraints = [models.UniqueConstraint(fields=["singleton"], name="whatsapp_inbox_settings_single_row")]

    def __str__(self) -> str:
        return str(self._meta.verbose_name)
