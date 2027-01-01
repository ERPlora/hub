"""The writes of tax categories: a new one (TAX-F02), one of the business's own corrected (TAX-F20), deactivated or
brought back (TAX-F21), and the category a write names. A factory category is never changed: what the business sold
and declared keeps the key, the rate and the rule it froze, whatever its category is called or whether it is active."""

from django.db import IntegrityError
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, NotFound
from live.operations import atomic, operation
from live.outbox import record_event

from apps.tax import events
from apps.tax.models import TaxCategory
from apps.tax.queries.categories import CATEGORY_NOT_FOUND, category_row
from apps.tax.queries.naming import category_by_reference, own_category_by_name
from apps.tax.schemas.categories import CategoryIn, CategoryOut, CategoryRefIn, CategoryRenameIn

CATEGORY_EXISTS = _("There is already a tax category with that key.")
CATEGORY_SYSTEM = _("A factory tax category cannot be changed.")
CATEGORY_ALREADY_ACTIVE = _("That tax category is already active.")
CATEGORY_ALREADY_INACTIVE = _("That tax category is already deactivated.")


@operation(
    "tax.category.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tax.manage",
    input=CategoryIn,
    output=CategoryOut,
    ai={
        "asks": {
            "en": (
                "create a tax category for books",
                "add a VAT category called Takeaway food",
                "new tax category product.flowers named Flowers",
            ),
            "es": (
                "da de alta una categoría fiscal para los libros",
                "añade una categoría de IVA que se llame Comida para llevar",
                "nueva categoría de impuestos product.flores con el nombre Flores",
                "hazme una categoría fiscal nueva para las flores",
            ),
        },
        "description": "Create a tax category with its key (the one products and services link to, such as "
        "product.books) and its name. It brings no rate: create its rule next.",
        "risk": "normal",
    },
)
def create_category(ctx: OperationContext, data: CategoryIn) -> dict:
    """Create a tax category with its key (the one products and services link to, such as food.takeaway) and its name.

    It brings no rate: its rule is created next with tax.rule.create. The key is unique and never changes.
    """
    try:
        with atomic():
            category = TaxCategory.objects.create(**data.model_dump())
    except IntegrityError:  # the key is the only unique field
        raise Conflict(
            CATEGORY_EXISTS,
            code="tax.category_exists",
            fields={"key": str(CATEGORY_EXISTS)},
        ) from None
    record_event(
        ctx, events.CATEGORY_CREATED, {"id": str(category.id), "key": category.key}
    )
    return category_row(category)


def _own_category(reference: str) -> TaxCategory:
    """The category of the business's own a person names (also a deactivated one, by its name), locked until the
    COMMIT without holding back a write of another app that only names it."""
    category = category_by_reference(reference) or own_category_by_name(reference)
    if category is None:
        raise NotFound(CATEGORY_NOT_FOUND)
    if category.is_system:
        raise Conflict(CATEGORY_SYSTEM, code="tax.category_system")
    return TaxCategory.objects.select_for_update(no_key=True).get(pk=category.pk)


@operation(
    "tax.category.rename",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tax.manage",
    input=CategoryRenameIn,
    output=CategoryOut,
    ai={
        "asks": {
            "en": (
                "rename the tax category Books to Books and magazines",
                "I wrote the name of my VAT category for books wrong: fix it",
                "call the VAT category for flowers Flowers and plants, and change its description",
            ),
            "es": (
                "cambia el nombre de la categoría fiscal Libros a Libros y revistas",
                "escribí mal el nombre de mi categoría de IVA de los libros: corrígelo",
                "que la categoría de impuestos product.flores se llame Flores y plantas",
            ),
        },
        "description": "Correct the label or the description of a tax category of the business's own, found by its key "
        "or by an alias; its key never changes and a factory category is never changed. What was sold does not change.",
        "risk": "normal",
    },
)
def rename_category(ctx: OperationContext, data: CategoryRenameIn) -> dict:
    """Correct the name or the description of a tax category of the business's own, found by its key, its name or an alias.

    Its key never changes, a factory category is never changed and what was sold does not change; a field left out is
    kept.
    """
    category = _own_category(data.tax_category_key)
    said = {field: value for field, value in (("name", data.name), ("description", data.description)) if value is not None}
    changed = [field for field, value in said.items() if getattr(category, field) != value]
    if changed:
        for field in changed:
            setattr(category, field, said[field])
        category.save(update_fields=[*changed, "updated_at"])
        record_event(ctx, events.CATEGORY_RENAMED, {"id": str(category.id), "key": category.key})
    return category_row(category)


def _switch(ctx: OperationContext, category: TaxCategory, active: bool) -> dict:
    if category.is_active == active:
        message, code = (
            (CATEGORY_ALREADY_ACTIVE, "tax.category_already_active")
            if active
            else (CATEGORY_ALREADY_INACTIVE, "tax.category_already_inactive")
        )
        raise Conflict(message, code=code)
    category.is_active = active
    category.save(update_fields=["is_active", "updated_at"])
    record_event(
        ctx,
        events.CATEGORY_ACTIVATED if active else events.CATEGORY_DEACTIVATED,
        {"id": str(category.id), "key": category.key},
    )
    return category_row(category)


@operation(
    "tax.category.deactivate",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tax.manage",
    input=CategoryRefIn,
    output=CategoryOut,
    ai={
        "asks": {
            "en": (
                "deactivate the tax category Fresh flowers",
                "I no longer need my VAT category for books: stop offering it",
                "hide the tax category I created by mistake from the lists",
            ),
            "es": (
                "desactiva la categoría fiscal Flores frescas",
                "mi categoría de IVA de los libros sobra: deja de ofrecerla",
                "que no salga en las listas la categoría de impuestos que creé por error",
            ),
        },
        "description": "Deactivate a tax category of the business's own, named by its key, its name or an alias: it is "
        "no longer offered to choose for a product, a service or a menu, and whatever still has it cannot be sold "
        "until another category is chosen or it is brought back with tax.category.activate. What was sold does not "
        "change; a factory category is never deactivated.",
        "risk": "high",
    },
)
def deactivate_category(ctx: OperationContext, data: CategoryRefIn) -> dict:
    """Deactivate a tax category of the business's own, named by its key, its name or an alias: it is no longer offered for
    a product, a service or a menu.

    Whatever still has it cannot be sold until another category is chosen or it is brought back with
    tax.category.activate. What was sold does not change; a factory category is never deactivated.
    """
    return _switch(ctx, _own_category(data.tax_category_key), active=False)


@operation(
    "tax.category.activate",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="tax.manage",
    input=CategoryRefIn,
    output=CategoryOut,
    ai={
        "asks": {
            "en": (
                "reactivate the tax category Fresh flowers",
                "give me back my deactivated VAT category for books",
                "flowers are on sale again: offer their tax category product.flowers again",
            ),
            "es": (
                "reactiva la categoría fiscal Flores frescas",
                "recupera mi categoría de IVA de los libros que está desactivada",
                "vuelve a ofrecer la categoría de impuestos product.flores",
            ),
        },
        "description": "Bring back a deactivated tax category of the business's own, named by its key or its name: it "
        "is offered to choose again, and what still has it can be sold again with its rules.",
        "risk": "high",
    },
)
def activate_category(ctx: OperationContext, data: CategoryRefIn) -> dict:
    """Bring back a deactivated tax category of the business's own, named by its key or its name: it is offered to choose
    again.

    What still has it can be sold again with its rules; the opposite of tax.category.deactivate.
    """
    return _switch(ctx, _own_category(data.tax_category_key), active=True)


def _category(reference: str, field: str = "tax_category_key") -> TaxCategory:
    category = category_by_reference(reference)
    if category is None:
        raise InvalidPayload(
            str(CATEGORY_NOT_FOUND),
            code="invalid_field",
            fields={field: str(CATEGORY_NOT_FOUND)},
        )
    return category
