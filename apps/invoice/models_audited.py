"""Who made a record of Invoicing and who changed it last, and when: the four fields a quote and a document template
share."""

from django.db import models
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

ACTOR_MAX_LENGTH = 128


class Audited(UUIDModel):
    created_at = models.DateTimeField(pgettext_lazy("invoice", "created at"), auto_now_add=True)
    created_by = models.CharField(pgettext_lazy("invoice", "created by"), max_length=ACTOR_MAX_LENGTH, blank=True)
    updated_at = models.DateTimeField(pgettext_lazy("invoice", "updated at"), auto_now=True)
    updated_by = models.CharField(pgettext_lazy("invoice", "updated by"), max_length=ACTOR_MAX_LENGTH, blank=True)

    class Meta:
        abstract = True
