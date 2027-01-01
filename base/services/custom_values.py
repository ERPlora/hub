"""A record's values of the business's own fields (``base.custom_fields``), checked against their fields and written on
its ``custom_data``. An app's operation calls these inside its own transaction and saves the record.

Deleting a field takes its values off every record, so whoever writes both takes the fields first (:func:`hold_fields`)
and the record after: neither waits in a circle, and no value of a deleted field is left behind.
"""

import math
from collections.abc import Iterable
from datetime import date
from decimal import Decimal, InvalidOperation
from uuid import UUID

from django.apps import apps
from django.db.models import F, Func, JSONField, Model, TextField, Value
from django.db.models.functions import Cast
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import InvalidPayload
from live.permissions import refusal

from base.custom_fields import asks_required, entity_of, permission_of
from base.models.custom_fields import CustomField
from base.queries.custom_fields import FIELD_UNAVAILABLE, FIELD_UNAVAILABLE_CODE, fields_of
from base.schemas.custom_fields import CustomFieldValueIn

REQUIRED = _("This field is required.")
INVALID_NUMBER = _("Enter a number.")
INVALID_DATE = _("Enter a valid date.")
INVALID_BOOLEAN = _("Choose yes or no.")
INVALID_OPTION = _("Choose one of the options.")
#: What a yes or no takes and how it is kept.
BOOLEANS = {"true": "true", "1": "true", "false": "false", "0": "false"}

Type = CustomField.FieldType


def _is_number(value: str) -> bool:
    try:
        return math.isfinite(Decimal(value))
    except InvalidOperation:
        return False


def _is_date(value: str) -> bool:
    try:
        return len(value) == 10 and bool(date.fromisoformat(value))
    except ValueError:
        return False


#: What a value of each type must be, and what is said of one that is not; the texts take anything.
_CHECKS = {
    Type.NUMBER: (lambda field, value: _is_number(value), "base.record_field_invalid_number", INVALID_NUMBER),
    Type.DATE: (lambda field, value: _is_date(value), "base.record_field_invalid_date", INVALID_DATE),
    Type.BOOLEAN: (lambda field, value: value.lower() in BOOLEANS, "base.record_field_invalid_boolean", INVALID_BOOLEAN),
    Type.SELECT: (lambda field, value: value in field.options, "base.record_field_invalid_option", INVALID_OPTION),
}


def problem_of(field: CustomField, value: str) -> tuple[str, str] | None:
    """The code and the message of a ``value`` that ``field`` does not take; ``None`` for one it takes."""
    if not value or field.field_type not in _CHECKS:
        return None
    takes, code, message = _CHECKS[field.field_type]
    return None if takes(field, value) else (code, message)


def hold_fields(model: type[Model] | Model, ids: Iterable[UUID] | None = None) -> None:
    """Holds until the COMMIT the fields ``ids`` of the records of ``model``, or all of them: called before the record is
    locked."""
    fields = CustomField.objects.select_for_update().filter(entity=entity_of(model)).order_by("id")
    list(fields if ids is None else fields.filter(pk__in=list(ids)))


def hold_sent(model: type[Model], sent: list[CustomFieldValueIn] | None) -> None:
    """:func:`hold_fields` for the values a change of a record of ``model`` sends: nothing without any."""
    if sent:
        hold_fields(model, [item.field_id for item in sent])


def put_sent(ctx: OperationContext, record: Model, sent: list[CustomFieldValueIn] | None) -> dict:
    """:func:`set_values` of what the record's own form sends, as the columns it changes; none when it sends no
    ``field_values`` at all, which asks for no required field either."""
    if sent is None or not set_values(ctx, record, sent):
        return {}
    return {"custom_data": record.custom_data}


def set_values(
    ctx: OperationContext, record: Model, sent: list[CustomFieldValueIn], *, required: bool = True
) -> bool:
    """Puts the values ``sent`` on ``record`` (an empty one takes it off); whether any changed. The caller saves it.

    ``InvalidPayload`` names every problem under its field (``field_values.<id>``) and changes nothing. Only an active
    field takes a value; one the record already holds stays as it is, even if its field changed since. Every required
    field must end up with one, unless ``required`` is false: only the record's own form asks for them, never what
    creates it quickly, in bulk or by itself.
    """
    permission = permission_of(record)
    if not ctx.has(permission):
        raise refusal(permission)
    fields = {field.id: field for field in fields_of(record)}
    kept = dict(record.custom_data)
    problems = put_values(fields, kept, sent)
    for field in fields.values() if required and asks_required() else ():
        if field.is_required and not kept.get(str(field.id)):
            problems.setdefault(str(field.id), ("base.record_field_required", REQUIRED))
    if problems:
        code, message = next(iter(problems.values()))
        raise InvalidPayload(
            message, code=code, fields={f"field_values.{key}": text for key, (_code, text) in problems.items()}
        )
    changed = kept != record.custom_data
    record.custom_data = kept
    return changed


def put_values(
    fields: dict[UUID, CustomField], kept: dict[str, str], sent: list[CustomFieldValueIn]
) -> dict[str, tuple[str, str]]:
    """Puts the values ``sent`` on ``kept``, what a record keeps, and says the code and the message of each one its field
    of ``fields`` does not take, by its id. What reads many records at once asks for the fields once."""
    problems = {str(item.field_id): _put(kept, fields.get(item.field_id), item) for item in sent}
    return {key: problem for key, problem in problems.items() if problem}


def _put(kept: dict[str, str], field: CustomField | None, item: CustomFieldValueIn) -> tuple[str, str] | None:
    """``item`` on ``kept``, or why its field does not take it."""
    if field is None:
        return FIELD_UNAVAILABLE_CODE, FIELD_UNAVAILABLE
    key = str(field.id)
    if item.value == kept.get(key):
        return None
    if problem := problem_of(field, item.value):
        return problem
    if item.value:
        kept[key] = BOOLEANS[item.value.lower()] if field.field_type == Type.BOOLEAN else item.value
    else:
        kept.pop(key, None)
    return None


def move_values(source: Model, target: Model) -> None:
    """Gives ``target`` the values of ``source`` it lacks; a field both have stays with each. The caller saves them."""
    clash = source.custom_data.keys() & target.custom_data.keys()
    target.custom_data = source.custom_data | target.custom_data
    source.custom_data = {key: value for key, value in source.custom_data.items() if key in clash}


class _Without(Func):
    """A JSON object without one of its keys."""

    template = "(%(expressions)s)"
    arg_joiner = " - "
    output_field = JSONField()


def _holding(field: CustomField):
    return apps.get_model(field.entity)._base_manager.filter(custom_data__has_key=str(field.id))


def has_values(field: CustomField) -> bool:
    return _holding(field).exists()


def forget_values(field: CustomField) -> None:
    """Takes the values of ``field`` off every record that holds one, deleted ones too."""
    list(_holding(field).select_for_update().order_by("pk").values_list("pk", flat=True))
    _holding(field).update(custom_data=_Without(F("custom_data"), Cast(Value(str(field.id)), TextField())))
