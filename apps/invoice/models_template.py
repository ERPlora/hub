"""The business's document templates: the look (logo and colour) and the free texts its quotes and invoices start from.

A template keeps the free blocks of a sheet (``blocks``, as a quote and an invoice keep theirs) and its footer note
(``notes``); never a customer nor an item. ``logo`` is the name of its own image in :data:`LOGO_FOLDER`; empty, the
document shows the business's logo. At most one template is the one new documents start from (``is_default``).
"""

from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _

from apps.invoice.models_audited import Audited

NAME_MAX_LENGTH = 80
LOGO_MAX_LENGTH = 200
#: The colour of the A4 before any template.
DOCUMENT_COLOR = "#0091ce"
COLOR_RE = r"^#[0-9a-f]{6}$"
#: Where a template's own logo is kept under its hub's prefix: the folder ``public_media`` serves (apps.py).
LOGO_FOLDER = "invoice/logos/"
NAME_UNIQUE = "invoice_document_template_name_unique"


class DocumentTemplate(Audited):
    name = models.CharField(_("name"), max_length=NAME_MAX_LENGTH)
    is_default = models.BooleanField(_("used for new documents"), default=False)
    logo = models.CharField(_("logo"), max_length=LOGO_MAX_LENGTH, blank=True, default="")
    color = models.CharField(_("colour"), max_length=7, default=DOCUMENT_COLOR)
    blocks = models.JSONField(_("blocks"), default=list, blank=True)
    notes = models.TextField(_("notes"), blank=True, default="")

    class Meta:
        verbose_name = _("document template")
        verbose_name_plural = _("document templates")
        ordering = [Lower("name"), "id"]
        constraints = [
            models.UniqueConstraint(Lower("name"), name=NAME_UNIQUE),
            models.UniqueConstraint(
                fields=["is_default"], condition=Q(is_default=True), name="invoice_document_template_one_default"
            ),
            models.CheckConstraint(condition=Q(color__regex=COLOR_RE), name="invoice_document_template_color"),
        ]

    def __str__(self) -> str:
        return self.name


class Templated(models.Model):
    """A quote or an invoice keeps the template whose logo and colour it shows; empty, the business's logo and the
    documents' colour. Deleting a template moves its documents to the one used for new documents first."""

    template = models.ForeignKey(
        DocumentTemplate,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="+",
        verbose_name=_("document template"),
    )

    class Meta:
        abstract = True
