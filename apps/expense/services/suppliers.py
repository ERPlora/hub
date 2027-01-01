"""Changing a supplier's name, tax ID or custom fields: the expenses already filed keep the name and tax ID of their document."""

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.expense import events
from apps.expense.models import Supplier
from apps.expense.queries.expenses import MANAGE
from apps.expense.queries.suppliers import counted, find_supplier, with_fields
from apps.expense.schemas import SupplierDetailOut, SupplierPatchIn
from base.custom_field_words import said_values
from base.services.custom_values import hold_sent, put_sent

SUPPLIER_EXISTS = _("There is already a supplier with that tax ID.")


@operation(
    "expense.supplier.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=SupplierPatchIn,
    output=SupplierDetailOut,
    expose_api=True,
    ai={
        "description": "Changes a supplier's name, tax ID or custom fields (field_values), by its id; never to a tax ID "
        "another supplier has.",
        "risk": "normal",
        "check": "expense.supplier.get",
        "asks": {
            "en": ("rename that supplier to Iberdrola Clientes", "correct the tax ID of that supplier to B12345678"),
            "es": ("cambia el nombre de ese proveedor a Iberdrola Clientes", "corrige el NIF de ese proveedor a B12345678"),
        },
        "summary": said_values,
    },
)
def supplier_update(ctx: OperationContext, data: SupplierPatchIn) -> Supplier:
    """Changes a supplier's name, tax ID or custom fields, by its id, only in what is sent; the tax ID is kept in
    capitals. A tax ID another supplier already has is refused."""
    hold_sent(Supplier, data.field_values)
    supplier = find_supplier(data.id, lock=True)
    given = data.model_dump(exclude_unset=True, exclude={"id", "field_values"})
    changes = {}
    if given.get("name"):
        changes["name"] = given["name"]
    if "tax_id" in given:
        changes["tax_id"] = (given["tax_id"] or "").strip().upper()
    changes = {field: value for field, value in changes.items() if getattr(supplier, field) != value}
    if changes.get("tax_id") and Supplier.objects.filter(tax_id=changes["tax_id"]).exclude(pk=supplier.pk).exists():
        with translation.override(ctx.language):
            taken = str(SUPPLIER_EXISTS)
            raise Conflict(taken, code="expense.supplier_exists", fields={"tax_id": taken})
    changes |= put_sent(ctx, supplier, data.field_values)
    if changes:
        for field, value in changes.items():
            setattr(supplier, field, value)
        supplier.save(update_fields=[*changes, "updated_at"])
        record_event(ctx, events.SUPPLIER_UPDATED, {"id": str(supplier.pk)})
    return with_fields(ctx, counted().get(pk=supplier.pk))
