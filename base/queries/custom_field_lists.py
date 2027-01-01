"""The business's own fields in the list of the records that take them: what its search finds in their texts, its filters
by a choice or a yes or no, and each row with its values, which the list's download writes. All of it only for whoever
may read those fields."""

from django.db.models import Model, Q, QuerySet
from django.db.models.fields.json import KeyTextTransform
from live.context import OperationContext
from live.errors import InvalidPayload

from base.custom_fields import permission_of
from base.models.custom_fields import CustomField
from base.queries.custom_fields import FIELD_UNAVAILABLE, FIELD_UNAVAILABLE_CODE, fields_of
from base.text_search import contains_text

Type = CustomField.FieldType
TEXTS = (Type.TEXT, Type.TEXTAREA)
CHOICES = (Type.SELECT, Type.BOOLEAN)


def _seen(ctx: OperationContext, model: type[Model]) -> QuerySet[CustomField]:
    fields = fields_of(model)
    return fields if ctx.has(permission_of(model)) else fields.none()


def saying(ctx: OperationContext, model: type[Model], term: str) -> Q:
    """The records of ``model`` whose text fields hold ``term``: joined with ``|`` to what the list's own search looks
    into."""
    texts = [KeyTextTransform(str(field.id), "custom_data") for field in _seen(ctx, model).filter(field_type__in=TEXTS)]
    return contains_text(term, *texts) if texts else Q(pk__in=[])


def narrowed(ctx: OperationContext, rows: QuerySet, filters: list[str]) -> QuerySet:
    """``rows`` that keep every one of ``filters`` (``<field id>:<value>``): an option of a select, or true or false, a
    yes or no never said being a no."""
    if not filters:
        return rows
    fields = {str(field.id): field for field in _seen(ctx, rows.model).filter(field_type__in=CHOICES)}
    for asked in filters:
        field_id, _colon, value = asked.partition(":")
        field = fields.get(field_id)
        if field is None:
            raise InvalidPayload(
                FIELD_UNAVAILABLE, code=FIELD_UNAVAILABLE_CODE, fields={"field_filters": FIELD_UNAVAILABLE}
            )
        if field.field_type == Type.BOOLEAN and value == "false":
            rows = rows.exclude(custom_data__contains={field_id: "true"})
        else:
            rows = rows.filter(custom_data__contains={field_id: value})
    return rows


def with_values(ctx: OperationContext, model: type[Model], rows: list) -> list:
    """``rows``, records of ``model``, each with its ``field_values``: its value of each active field, by the field's
    id."""
    seen = [str(pk) for pk in _seen(ctx, model).values_list("pk", flat=True)]
    for row in rows:
        row.field_values = {key: row.custom_data[key] for key in seen if key in row.custom_data}
    return rows
