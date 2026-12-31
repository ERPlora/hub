"""Where the agent works: every app that gives it work, but those the business removed it from."""

from django.db import models
from django.utils.translation import gettext_lazy as _
from live.models import UUIDModel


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
