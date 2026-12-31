"""Where the agent works (every app that gives it work, but those the business removed it from) and how much it thinks."""

from django.db import models
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

from base.models.access import ACTOR_MAX_LENGTH


class Assignment(UUIDModel):
    """What the business chose for an app; without a row, the agent is assigned to it."""

    app = models.CharField(_("app"), max_length=64, unique=True)
    assigned = models.BooleanField(_("assigned"), default=True, db_default=True)
    created_at = models.DateTimeField(_("chosen on"), auto_now_add=True)

    class Meta:
        verbose_name = _("app of the agent")
        verbose_name_plural = _("apps of the agent")

    def __str__(self) -> str:
        return self.app


class Settings(UUIDModel):
    """The agent's settings: one row per business at most; without it, the factory values apply."""

    class Level(models.TextChoices):
        NORMAL = "normal", pgettext_lazy("agent level", "Normal")
        DEEP = "deep", pgettext_lazy("agent level", "Deep")

    singleton = models.BooleanField(_("single row"), default=True, editable=False)
    level = models.CharField(_("how much it thinks"), max_length=10, choices=Level.choices, default=Level.NORMAL)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)
    updated_by = models.CharField(_("updated by"), max_length=ACTOR_MAX_LENGTH, blank=True)

    class Meta:
        verbose_name = _("agent settings")
        verbose_name_plural = _("agent settings")
        constraints = [models.UniqueConstraint(fields=["singleton"], name="agent_settings_single_row")]

    def __str__(self) -> str:
        return str(self._meta.verbose_name)
