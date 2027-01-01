"""The fields a business adds to its records, created, changed and deleted (``base.record_field.*``, BASE-F145)."""

from django.db import IntegrityError
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import AI, atomic, operation
from live.outbox import record_event

from base import events
from base.models.custom_fields import NAME_UNIQUE, CustomField
from base.permissions import CONFIGURE_CUSTOM_FIELDS
from base.queries.custom_fields import find_field, offered
from base.schemas.custom_fields import (
    OPTIONS_MISSING,
    CustomFieldDeletedOut,
    CustomFieldIn,
    CustomFieldPatchIn,
    CustomFieldRefIn,
    CustomFieldRow,
)
from base.services.custom_values import forget_values, has_values

ENTITY_UNKNOWN = _("These records take no custom fields.")
HAS_VALUES = _("This field already has values: its type cannot change.")
NAME_TAKEN = _("There is already a field with that name. Choose another name.")


# Named «record_field» and not «custom_field»: the assistant ranks its tools by the stem of a word, and «custom» is the one of
# «customer», so whoever asks about their customers would be offered these first.


def _save(field: CustomField) -> None:
    try:
        with atomic():
            field.save()
    except IntegrityError as error:
        if NAME_UNIQUE not in str(error):
            raise
        raise Conflict(NAME_TAKEN, code="base.record_field_name_taken", fields={"name": NAME_TAKEN}) from None


def _told(field: CustomField) -> dict[str, str]:
    return {"id": str(field.id), "entity": field.entity}


@operation(
    "base.record_field.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=CONFIGURE_CUSTOM_FIELDS,
    input=CustomFieldIn,
    output=CustomFieldRow,
    ai=AI(
        "Creates an extra field, one of the business's own, on every record of a kind (base.record_field.entities lists them): name, type (text, "
        "number, date, boolean, select, textarea), options of a select, order and whether it is required when the "
        "record is saved in full.",
        asks={
            "en": ("add a custom field for shoe size", "I want a field for the pet's name on every card"),
            "es": (
                "añade un campo para la talla de camiseta",
                "quiero apuntar en cada ficha el nombre de su mascota",
            ),
        },
    ),
)
def create_field(ctx: OperationContext, data: CustomFieldIn) -> CustomField:
    """Creates a field of the business's own on every record of a kind. It has a name, a type, the options of a select,
    a place and whether it is required when the record is saved in full.

    The types are text, number, date, boolean, select and textarea; base.record_field.entities lists the records that
    take fields. A kind of record the business cannot add fields to is refused."""
    if data.entity not in offered(ctx):
        raise InvalidPayload(
            ENTITY_UNKNOWN, code="base.record_field_entity_unknown", fields={"entity": ENTITY_UNKNOWN}
        )
    field = CustomField(**data.model_dump())
    _save(field)
    record_event(ctx, events.CUSTOM_FIELD_CREATED, _told(field))
    return field


@operation(
    "base.record_field.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=CONFIGURE_CUSTOM_FIELDS,
    input=CustomFieldPatchIn,
    output=CustomFieldRow,
    ai={
        "description": "Updates or deactivates an extra field, by its id or current name; its type cannot change once records have "
        "values, and a select keeps at least one option.",
        "check": "base.record_field.find",
        "asks": {
            "en": ("make the shoe size field required", "let the size field also take XL", "turn the pet field off"),
            "es": (
                "haz obligatorio el campo talla",
                "que el campo talla admita también XL",
                "cambia el nombre del campo mascota",
            ),
        },
    },
)
def update_field(ctx: OperationContext, data: CustomFieldPatchIn) -> CustomField:
    """Changes or deactivates a field of the business's own, by its id or current name; only what is sent changes.

    Its type cannot change once records have values in it, and a select keeps at least one option."""
    field = find_field(ctx, data, lock=True)
    sent = data.model_dump(exclude_none=True, exclude={"id", "field"})
    new_type = sent.get("field_type", field.field_type)
    if new_type != field.field_type and has_values(field):
        raise Conflict(HAS_VALUES, code="base.record_field_has_values", fields={"field_type": HAS_VALUES})
    sent["options"] = sent.get("options", field.options) if new_type == CustomField.FieldType.SELECT else []
    if new_type == CustomField.FieldType.SELECT and not sent["options"]:
        raise InvalidPayload(OPTIONS_MISSING, fields={"options": OPTIONS_MISSING})
    changes = {name: value for name, value in sent.items() if getattr(field, name) != value}
    if changes:
        for name, value in changes.items():
            setattr(field, name, value)
        _save(field)
        record_event(ctx, events.CUSTOM_FIELD_UPDATED, _told(field))
    return field


@operation(
    "base.record_field.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=CONFIGURE_CUSTOM_FIELDS,
    input=CustomFieldRefIn,
    output=CustomFieldDeletedOut,
    ai={
        "description": "Deletes an extra field, by its id or name, and the values every record had in it.",
        "risk": "high",
        "check": "base.record_field.find",
        "asks": {
            "en": ("delete the shoe size field", "remove the pet field from the cards"),
            "es": ("borra el campo talla", "elimina el campo de mascota de las fichas"),
        },
    },
)
def delete_field(ctx: OperationContext, data: CustomFieldRefIn) -> dict:
    """Deletes a field of the business's own, by its id or name, and the value every record had in it."""
    field = find_field(ctx, data, lock=True)
    told = _told(field)
    forget_values(field)
    field.delete()
    record_event(ctx, events.CUSTOM_FIELD_DELETED, told)
    return {"id": told["id"]}
