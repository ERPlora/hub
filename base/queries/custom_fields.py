"""The fields a business adds to its records (``base.record_field.*``, BASE-F145), and a record's values of them, which its
own ``custom_data`` keeps under each field's id."""

import json
from collections.abc import Iterable
from uuid import UUID

from django.db.models import Model, QuerySet
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import operation
from psycopg import sql

from base.apps_on import active_apps
from base.custom_fields import CustomFieldEntity, declared, entity_of, permission_of, yes_or_no
from base.models.custom_fields import SHOWN_ORDER, CustomField
from base.ordering import list_order
from base.permissions import VIEW_HOME
from base.schemas.custom_fields import (
    CustomFieldEntitiesIn,
    CustomFieldEntitiesOut,
    CustomFieldEntityIn,
    CustomFieldEntityNameOut,
    CustomFieldValueSaidIn,
    CustomFieldValueSaidOut,
    CustomFieldListIn,
    CustomFieldPage,
    CustomFieldRefIn,
    CustomFieldRow,
    FieldValueOfCopyIn,
)
from base.text_search import contains_text

FIELD_UNAVAILABLE = _("That field no longer exists.")
FIELD_UNAVAILABLE_CODE = "base.record_field_unavailable"
SEVERAL_MATCH = _("Several match “%(reference)s”: give the id.")


def offered(ctx: OperationContext) -> dict[str, CustomFieldEntity]:
    """Those of the apps that are on whose fields ``ctx`` may see: an app turned off keeps its own, out of sight."""
    on = active_apps(ctx.scope)
    return {name: entity for name, entity in declared().items() if name.split(".")[0] in on and ctx.has(entity.permission)}


def _fields(ctx: OperationContext) -> QuerySet[CustomField]:
    return CustomField.objects.filter(entity__in=offered(ctx))


@operation(
    "base.record_field.entities",
    kind="query",
    permission=VIEW_HOME,
    input=CustomFieldEntitiesIn,
    output=CustomFieldEntitiesOut,
)
def list_entities(ctx: OperationContext, data: CustomFieldEntitiesIn) -> dict:
    """Lists the records that take fields of the business's own, by the name base.record_field.create takes, of the apps
    that are on."""
    with translation.override(ctx.language):
        return {"entities": [{"entity": name, "label": str(entity.label)} for name, entity in offered(ctx).items()]}


@operation(
    "base.record_field.entity",
    kind="query",
    permission=VIEW_HOME,
    input=CustomFieldEntityIn,
    output=CustomFieldEntityNameOut,
    not_for_models="system",
)
def entity_name(ctx: OperationContext, data: CustomFieldEntityIn) -> dict:
    """The name the screens give the records a field is of, for the card of a write that names them; no route."""
    entity = offered(ctx).get(data.entity)
    with translation.override(ctx.language):
        return {"entity": data.entity, "label": None if entity is None else str(entity.label)}


@operation(
    "base.record_field.value",
    kind="query",
    permission=VIEW_HOME,
    input=CustomFieldValueSaidIn,
    output=CustomFieldValueSaidOut,
    not_for_models="system",
)
def value_words(ctx: OperationContext, data: CustomFieldValueSaidIn) -> dict:
    """A yes or no field's value as the record shows it, for the card of a write that sets it; none for any other value,
    which the card says itself. No route."""
    field = _fields(ctx).filter(id=data.field_id).first()
    if field is None or field.field_type != CustomField.FieldType.BOOLEAN:
        return {"label": None}
    with translation.override(ctx.language):
        return {"label": yes_or_no(data.value)}


@operation(
    "base.record_field.list",
    kind="query",
    permission=VIEW_HOME,
    input=CustomFieldListIn,
    output=CustomFieldPage,
)
def list_fields(ctx: OperationContext, params: CustomFieldListIn) -> dict:
    """Lists the fields the business added to its records, with their type, options and whether they are required.
    Filtered by record, name, type, required or active, in pages of up to 100."""
    fields = _fields(ctx)
    if params.search:
        fields = fields.filter(contains_text(params.search, "name"))
    wanted = params.model_dump(include={"entity", "field_type", "is_required", "is_active"}, exclude_none=True)
    order = list_order(params.sort, *SHOWN_ORDER, descending=params.descending, nulls_last=True)
    fields = fields.filter(**wanted).order_by(*order)
    return {
        "rows": list(fields[params.offset : params.offset + params.limit]),
        "total": fields.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "base.record_field.detail",
    kind="query",
    permission=VIEW_HOME,
    input=CustomFieldRefIn,
    output=CustomFieldRow,
)
def field_detail(ctx: OperationContext, data: CustomFieldRefIn) -> CustomField:
    """One field of the business's own, by its id or name: the records it is on, its type, its options, its place and
    whether it is required or active."""
    return find_field(ctx, data)


# What changing or deleting a field takes, by its id or by the words a person said, which both check before the
# assistant's card.
@operation(
    "base.record_field.find",
    kind="query",
    permission=VIEW_HOME,
    input=CustomFieldRefIn,
    output=CustomFieldRow,
)
def find_said_field(ctx: OperationContext, data: CustomFieldRefIn) -> CustomField:
    return find_field(ctx, data)


def find_field(ctx: OperationContext, data: CustomFieldRefIn, *, lock: bool = False) -> CustomField:
    """The field ``data`` names, by its id or its name, an active one first; ``lock`` holds it until the COMMIT."""
    fields = _fields(ctx).select_for_update() if lock else _fields(ctx)
    if data.id is not None:
        found = list(fields.filter(pk=data.id))
    else:
        matches = list(fields.filter(name__iexact=(data.field or "").strip()))
        found = [field for field in matches if field.is_active] or matches
    if not found:
        raise NotFound(FIELD_UNAVAILABLE, code=FIELD_UNAVAILABLE_CODE)
    if len(found) > 1:
        raise Conflict(SEVERAL_MATCH % {"reference": data.field}, code="base.record_field_ambiguous")
    return found[0]


# ── For the apps whose records take them ──


def fields_of(model: type[Model] | Model) -> QuerySet[CustomField]:
    """The active fields of the records of ``model``, in the order they are shown."""
    return CustomField.objects.filter(entity=entity_of(model), is_active=True)


def named_field(model: type[Model] | Model, name: str) -> CustomField | None:
    """The field ``name`` of the records of ``model``, the case aside, an active one first; ``None`` without one."""
    found = CustomField.objects.filter(entity=entity_of(model), name__iexact=name.strip())
    return found.order_by("-is_active", "id").first()


def fields_still_here(ids: Iterable[UUID]) -> set[UUID]:
    """Those of ``ids`` that are fields of this business."""
    return set(CustomField.objects.filter(pk__in=list(ids)).values_list("pk", flat=True))


def shown_on(ctx: OperationContext, record: Model) -> list[dict]:
    """The active fields of ``record`` with its value of each (``CustomFieldValueOut``); none for whoever lacks the
    permission they ask for."""
    if not ctx.has(permission_of(record)):
        return []
    return [
        {
            "field_id": field.id,
            "name": field.name,
            "field_type": field.field_type,
            "options": field.options,
            "is_required": field.is_required,
            "sort_order": field.sort_order,
            "value": record.custom_data.get(str(field.id), ""),
        }
        for field in fields_of(record)
    ]


def values_by_name(record: Model) -> dict[str, str]:
    """What ``record`` keeps in its active fields, by their name."""
    return {field.name: record.custom_data[str(field.id)] for field in fields_of(record) if str(field.id) in record.custom_data}


def values_in_copy(conn, model: type[Model]) -> list[tuple[UUID, dict]]:
    """What each record of ``model`` keeps in the active fields of a separate copy of the business: the record's id and
    the field with its value (``FieldValueOfCopyIn``), in the order they are shown. ``conn`` is the copy's direct
    connection, so it is read by its own SQL. A copy from before the platform kept the fields gives none."""
    field, record = CustomField._meta, model._meta
    if conn.execute("SELECT to_regclass(%s)", [field.db_table]).fetchone()[0] is None:
        return []
    read = tuple(name for name in FieldValueOfCopyIn.model_fields if name != "value")
    # The options as their JSON text, whatever the connection makes of a jsonb.
    columns = [
        sql.SQL("f.{}::text" if name == "options" else "f.{}").format(sql.Identifier(field.get_field(name).column))
        for name in read
    ]
    query = sql.SQL(
        "SELECT r.{pk}, {columns}, r.custom_data ->> f.id::text FROM {records} r "
        "JOIN {fields} f ON f.entity = %s AND f.is_active AND (r.custom_data ->> f.id::text) IS NOT NULL "
        "ORDER BY {order}"
    ).format(
        pk=sql.Identifier(record.pk.column),
        columns=sql.SQL(", ").join(columns),
        records=sql.Identifier(record.db_table),
        fields=sql.Identifier(field.db_table),
        order=sql.SQL(", ").join(sql.Identifier("f", field.get_field(name).column) for name in SHOWN_ORDER),
    )
    found = []
    for row in conn.execute(query, [entity_of(model)]):
        item = dict(zip((*read, "value"), row[1:], strict=True))
        found.append((row[0], item | {"options": json.loads(item["options"])}))
    return found
