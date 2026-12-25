"""Whose an invoice is (INVOICE-F16 to INVOICE-F20): whoever issued it and whoever its sale is, read from what the
document kept of its sale when it was issued (who charged it, ``sold_by``, and the staff record it was attributed to,
``staff_id``), and a document follows its original, as Odoo's rectifying invoice keeps its original's salesperson: the
full invoice that replaced a ticket of theirs and what rectifies either are theirs, whoever issued them. Without «See
all invoices» a person lists, opens, prints and touches only theirs.

Each step reads the one before by a subquery, never through a relation: a lookup through a link that may be empty joins
it, and the lookups that lock a document (mark paid, replace, rectify) cannot lock the empty side of a join."""

from collections.abc import Collection
from uuid import UUID

from django.db.models import Q
from live.context import OperationContext

from apps.invoice.models import Invoice
from base.only_theirs import hearing
from base.queries.ownership import Owned

VIEW_INVOICES = "invoice.view_invoice"
ALL_INVOICES = "invoice.view_all_invoices"

#: Where a person's documents start: the ones they issued, and the ones of their sales.
_ISSUED = Owned(
    Invoice,
    all_permission=ALL_INVOICES,
    mine=lambda person: Q(created_by=person.username) | Q(sold_by=person.username) | Q(staff_id__in=person.records),
)
#: Those, and the full invoice that replaced a ticket of theirs.
_REPLACED = Owned(
    Invoice,
    all_permission=ALL_INVOICES,
    mine=lambda person: _ISSUED.mine(person) | Q(substitutes__in=_ISSUED.theirs(person)),
)

INVOICES = Owned(
    Invoice,
    all_permission=ALL_INVOICES,
    mine=lambda person: _REPLACED.mine(person) | Q(rectifies__in=_REPLACED.theirs(person)),
)


def openable(ctx: OperationContext, invoices: Collection[UUID]) -> frozenset[UUID]:
    """Of ``invoices``, by their id, the ones the caller may open: what a document linked with them says of each."""
    if not invoices or not ctx.has(VIEW_INVOICES):
        return frozenset()
    # What is read is the document that names them, not a list of invoices: ``hearing`` keeps the answer from being told
    # to the assistant as only the person's own.
    with hearing():
        return frozenset(INVOICES.visible(ctx).filter(pk__in=invoices).values_list("pk", flat=True))
