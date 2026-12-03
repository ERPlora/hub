"""What a quote and an invoice keep besides their figures: the kind of each row of their table, the free blocks around it
and the person the document is for the attention of (``document_layout.py`` says what each one is).

The columns come with a database default, so a process still on the previous code writes rows and documents without
them. The database keeps every figure of a section or a note at zero.
"""

from django.db import models
from django.db.models import Q
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy

from apps.invoice.document_layout import ITEM, NOTE, ROW_KINDS, SECTION, TEXT_ONLY

ATTENTION_MAX_LENGTH = 120


class RowKind(models.Model):
    kind = models.CharField(
        pgettext_lazy("document row", "kind"), max_length=10, choices=ROW_KINDS, default=ITEM, db_default=ITEM
    )

    class Meta:
        abstract = True


def only_items_carry_money(name: str, *figures: str) -> models.CheckConstraint:
    """The rule of the rows of the table ``name``: a row is an item, or else a section or a note with every figure at
    zero, also ``figures``, the ones that table has besides every row's."""
    zero = {**TEXT_ONLY, **dict.fromkeys(figures, 0)}
    return models.CheckConstraint(
        condition=Q(kind=ITEM) | Q(kind__in=(SECTION, NOTE), **zero), name=f"{name}_only_items_carry_money"
    )


class DocumentLayout(models.Model):
    # The free blocks in their order (``schemas/document_layout.py``): empty, only the table.
    blocks = models.JSONField(_("blocks"), blank=True, default=list, db_default=[])
    attention = models.CharField(
        _("for the attention of"), max_length=ATTENTION_MAX_LENGTH, blank=True, default="", db_default=""
    )

    class Meta:
        abstract = True
