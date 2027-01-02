"""The fields a business adds to its records (``base.custom_fields``)."""

from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.models import UUIDModel

NAME_UNIQUE = "base_customfield_name_unique"
#: The order of the fields of a record wherever they are shown: their place and, when it is the same, their name.
SHOWN_ORDER = ("sort_order", "name", "id")


class CustomField(UUIDModel):
    """A field of the business's own on every record of ``entity`` (``customer.customer``). A record keeps its value, as
    text, in its ``custom_data`` under this field's id, so a new name loses none."""

    class FieldType(models.TextChoices):
        TEXT = "text", pgettext_lazy("custom field type", "Text")
        NUMBER = "number", pgettext_lazy("custom field type", "Number")
        DATE = "date", pgettext_lazy("custom field type", "Date")
        BOOLEAN = "boolean", pgettext_lazy("custom field type", "Yes/No")
        SELECT = "select", pgettext_lazy("custom field type", "Select")
        TEXTAREA = "textarea", pgettext_lazy("custom field type", "Long text")

    entity = models.CharField(pgettext_lazy("custom field", "in"), max_length=80)
    name = models.CharField(_("name"), max_length=100)
    field_type = models.CharField(
        pgettext_lazy("custom field", "type"), max_length=16, choices=FieldType.choices, default=FieldType.TEXT
    )
    # The choices of a ``select`` field; empty for the other types.
    options = models.JSONField(pgettext_lazy("custom field", "options"), default=list, blank=True)
    is_required = models.BooleanField(pgettext_lazy("custom field", "required"), default=False)
    sort_order = models.PositiveIntegerField(pgettext_lazy("custom field", "order"), default=0)
    # An inactive field is not shown on the records nor required; its values stay.
    is_active = models.BooleanField(pgettext_lazy("custom field", "active"), default=True)
    created_at = models.DateTimeField(_("created at"), auto_now_add=True)
    updated_at = models.DateTimeField(_("updated at"), auto_now=True)

    class Meta:
        verbose_name = _("custom field")
        verbose_name_plural = _("custom fields")
        ordering = ["entity", *SHOWN_ORDER]
        constraints = [
            models.UniqueConstraint("entity", Lower("name"), condition=Q(is_active=True), name=NAME_UNIQUE),
        ]

    def __str__(self) -> str:
        return self.name
