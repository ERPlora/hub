"""The business's logo (``base.services.business_logo``): a hub model, in the business's own database."""

from django.db import models
from django.db.models import Q
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel


class BusinessLogo(UUIDModel):
    """The business's logo: one row at most; without it, or with no name, the business has none.

    ``name`` is the original's file in base's public folder (``base.media.LOGO_FOLDER``), named by its content; the
    print version is kept here too, the rows a receipt printer copies to the paper (``base.logo_raster``), so that
    printing never opens an image.
    """

    singleton = models.BooleanField(pgettext_lazy("business logo", "single row"), default=True, editable=False)
    name = models.CharField(pgettext_lazy("business logo", "file"), max_length=32, blank=True, default="", db_default="")
    print_width = models.PositiveSmallIntegerField(pgettext_lazy("business logo", "print width"), default=0, db_default=0)
    print_height = models.PositiveSmallIntegerField(
        pgettext_lazy("business logo", "print height"), default=0, db_default=0
    )
    print_rows = models.BinaryField(pgettext_lazy("business logo", "print dots"), default=b"", db_default=b"")
    updated_at = models.DateTimeField(pgettext_lazy("business logo", "updated at"), auto_now=True)

    class Meta:
        verbose_name = pgettext_lazy("business logo", "business logo")
        verbose_name_plural = pgettext_lazy("business logo", "business logo")
        constraints = [
            models.UniqueConstraint(fields=["singleton"], name="base_businesslogo_single_row"),
            models.CheckConstraint(condition=Q(singleton=True), name="base_businesslogo_singleton"),
        ]

    def __str__(self) -> str:
        return self.name or "No logo"
