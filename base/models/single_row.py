"""What a business keeps once at most (its settings, a counter): the row ``locked_single_row`` locks and makes."""

from django.db import models
from django.db.models import Q
from django.utils.translation import gettext_lazy as _
from live.models import UUIDModel


class SingleRow(UUIDModel):
    """A model with one row at most. Its ``Meta`` extends this one, which carries the constraints that keep it so."""

    singleton = models.BooleanField(_("single row"), default=True, editable=False)

    class Meta:
        abstract = True
        constraints = [
            models.UniqueConstraint(fields=["singleton"], name="%(app_label)s_%(class)s_single_row"),
            models.CheckConstraint(condition=Q(singleton=True), name="%(app_label)s_%(class)s_singleton"),
        ]
