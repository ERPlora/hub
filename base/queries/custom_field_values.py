"""Every value a business's records keep in its own fields, with what tells each record: what a blueprint carries of them
(``base.blueprint.custom_fields``). A record's own screen shows its values with it."""

from django.apps import apps
from django.db.models import Case, F, IntegerField, QuerySet, Sum, Value, When, Window
from live.context import OperationContext
from live.operations import INTERNAL, operation

from base.permissions import ADMINISTER_HUB
from base.queries.custom_fields import fields_of, offered
from base.schemas.custom_fields import CustomFieldValuesIn, CustomFieldValuesOut


def _existing(model) -> QuerySet:
    """The records of ``model`` that were neither deleted nor archived: a blueprint carries no other."""
    left_out = {"deleted_at", "archived_at"} & {field.name for field in model._meta.fields}
    return model._default_manager.filter(**dict.fromkeys(left_out))


@operation(
    "base.record_field.values",
    kind="query",
    permission=ADMINISTER_HUB,
    input=CustomFieldValuesIn,
    output=CustomFieldValuesOut,
    ai=INTERNAL,
)
def list_values(ctx: OperationContext, data: CustomFieldValuesIn) -> dict:
    """Record by record, each with its values in the order it shows them; a page may start in the middle of one."""
    entity = offered(ctx).get(data.entity)
    fields = list(fields_of(apps.get_model(data.entity))) if entity else []
    if not fields:
        return {"rows": [], "total": 0}
    counted = sum(
        Case(When(custom_data__has_key=str(field.id), then=1), default=0, output_field=IntegerField()) for field in fields
    ) + Value(0)
    order = [*entity.known_by[:1], "id"]
    holding = _existing(apps.get_model(data.entity)).annotate(held=counted).filter(held__gt=0)
    upto = Window(Sum("held"), order_by=[F(name).asc() for name in order])
    page = holding.annotate(upto=upto).filter(upto__gt=data.offset, upto__lte=data.offset + data.limit + F("held") - 1)
    rows = [
        (record.upto - record.held + at, {name: str(getattr(record, name) or "") for name in entity.known_by}, field, value)
        for record in page.order_by(*order)
        for at, (field, value) in enumerate(_kept(record, fields))
    ]
    return {
        "rows": [
            {"record": known, "field": field.name, "value": value}
            for at, known, field, value in rows
            if data.offset <= at < data.offset + data.limit
        ],
        "total": holding.aggregate(total=Sum("held"))["total"] or 0,
    }


def _kept(record, fields) -> list[tuple]:
    return [(field, record.custom_data[str(field.id)]) for field in fields if str(field.id) in record.custom_data]
