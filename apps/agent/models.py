"""Where the agent works: a row per app it is assigned to."""

from django.db import models
from django.utils.translation import gettext_lazy as _
from live.models import UUIDModel


class Assignment(UUIDModel):
    app = models.CharField(_("app"), max_length=64, unique=True)
    created_at = models.DateTimeField(_("assigned on"), auto_now_add=True)

    class Meta:
        verbose_name = _("app of the agent")
        verbose_name_plural = _("apps of the agent")

    def __str__(self) -> str:
        return self.app
