"""The business's own fields in a blueprint, for every kind of record that takes them (``base.custom_fields``): the
fields go before the records of their app and the values after them. An app declares its records and nothing else.

A value is told by its record's own columns (``known_by``) and written with the record's own change (``update``), so a
load goes through the same checks as its screen; only a required field left empty does not stop it.
"""

from collections import defaultdict
from collections.abc import Callable, Hashable
from dataclasses import dataclass
from functools import partial

from django.utils.module_loading import import_string
from django.utils.text import format_lazy
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import OperationError
from pydantic import ValidationError

from base.blueprint.calls import (
    Dataset,
    Loaded,
    call,
    count_of,
    create_each,
    given,
    identity,
    ids_of,
    natural_key,
    pages,
    reason,
    remover,
    rows_of,
    text_of,
)
from base.custom_fields import CustomFieldEntity, declared, required_left_out

FIELDS = "base.record_field.list"
VALUES = "base.record_field.values"
SHAPE = ("name", "field_type", "options", "is_required", "sort_order")
RECORD_MISSING = _("its record is not there")
RECORD_UNTOLD = _("“%(name)s” is left out: several records are alike, and the file does not say whose it is")
FIELD_MISSING = _("the custom field “%(field)s” is not there")

#: A function from a row of a file to the ids of the records of the business it may be of.
Finder = Callable[[dict], list[str]]


def before() -> dict[str, list[Dataset]]:
    """What each app brings before its records: their fields."""
    found: dict[str, list[Dataset]] = defaultdict(list)
    for name, entity in declared().items():
        found[name.split(".")[0]].append(_fields_of(name, entity))
    return dict(found)


def after() -> dict[str, list[Dataset]]:
    """What each app brings after its records: their values, for those a file can tell apart."""
    found: dict[str, list[Dataset]] = defaultdict(list)
    for name, entity in declared().items():
        if entity.update:
            found[name.split(".")[0]].append(_values_of(name, entity))
    return dict(found)


def _fields_of(name: str, entity: CustomFieldEntity) -> Dataset:
    mine = {"entity": name, "is_active": True}

    def load(ctx: OperationContext, rows: list[dict], loaded: Loaded) -> None:
        create_each(
            ctx, rows, loaded, name="base.record_field.create", key=lambda row: identity(row.get("name")),
            existing=[identity(row.name) for row in pages(ctx, FIELDS, entity=name)],
            build=lambda row: {**given(row, SHAPE), "entity": name}, label=lambda row: text_of(row, "name"),
        )  # fmt: skip

    return Dataset(
        key=f"{name}_field",
        label=format_lazy("{fields}: {records}", fields=_("Custom fields"), records=entity.label),
        rows=rows_of(FIELDS, SHAPE, **mine),
        ids=ids_of(FIELDS, **mine),
        count=count_of(FIELDS, **mine),
        load=load,
        remove=remover("base.record_field.delete"),
    )


def _values_of(name: str, entity: CustomFieldEntity) -> Dataset:
    return Dataset(
        key=f"{name}_field_value",
        label=format_lazy("{values}: {records}", values=_("Custom field values"), records=entity.label),
        rows=partial(_value_rows, name),
        count=lambda ctx: call(ctx, VALUES, entity=name, limit=1).total,
        load=partial(_load_values, name, entity),
        personal=entity.personal,
        models=(entity.model,),
    )


def _value_rows(name: str, ctx: OperationContext) -> list[dict]:
    return [{**row.record, "field": row.field, "value": row.value} for row in pages(ctx, VALUES, entity=name)]


def _finder_of(ctx: OperationContext, entity: CustomFieldEntity) -> Finder:
    if entity.finder:
        return import_string(entity.finder)(ctx)
    listed = entity.update.rsplit(".", 1)[0] + ".list"
    known: dict[tuple, list[str]] = defaultdict(list)
    for record in pages(ctx, listed):
        known[tuple(natural_key(str(getattr(record, column) or "")) for column in entity.known_by)].append(str(record.id))
    return lambda row: known.get(tuple(natural_key(text_of(row, column)) for column in entity.known_by), [])


def grouped(
    rows: list[dict], held: list[dict], finder: Finder, told: Callable[[dict], "Told"], loaded: Loaded
) -> list[tuple[str | None, list[dict]]]:  # fmt: skip
    """Each record with its ``rows`` the business does not hold yet (``held``: the ones it does), those of a record it
    does not have by its name. A row that may be of several records is given to none: it is there already if one of
    them holds just that, and told if not."""
    existing = {(record, told(row).part): text_of(row, "value") for row in held for record in finder(row)}
    by_record: dict[tuple, list[dict]] = {}
    for row in rows:
        records, said = finder(row), told(row)
        holding = [existing[record, said.part] for record in records if (record, said.part) in existing]
        if len(records) > 1 and text_of(row, "value") not in holding:
            loaded.refuse(said.record, str(RECORD_UNTOLD) % {"name": said.name})
        elif holding:
            loaded.already += 1
        else:
            record = next(iter(records), None)
            by_record.setdefault((record, "" if record else natural_key(said.record)), []).append(row)
    return [(record, theirs) for (record, _name), theirs in by_record.items()]


@dataclass(frozen=True)
class Told:
    """What a row says: its record by name, and what of that record it speaks of, as compared and by name."""

    record: str
    part: Hashable
    name: str


def _load_values(name: str, entity: CustomFieldEntity, ctx: OperationContext, rows: list[dict], loaded: Loaded) -> None:
    write = _Values(ctx, entity.update, loaded, {})
    write.fields.update({natural_key(row.name): row.id for row in pages(ctx, FIELDS, entity=name, is_active=True)})

    def told(row: dict) -> Told:
        field = text_of(row, "field")
        return Told(text_of(row, entity.known_by[0]), natural_key(field), field)

    for record, values in grouped(rows, _value_rows(name, ctx), _finder_of(ctx, entity), told, loaded):
        write.on(record, told(values[0]).record, values)


@dataclass(frozen=True)
class _Values:
    """The values of one record, in one change of it: one it refuses leaves all of them out, and is told once."""

    ctx: OperationContext
    update: str
    loaded: Loaded
    fields: dict

    def on(self, record: str | None, label: str, values: list[dict]) -> None:
        sent = []
        for row in values:
            field = self.fields.get(natural_key(text_of(row, "field")))
            if record is None or field is None:
                missing = RECORD_MISSING if record is None else FIELD_MISSING
                self.loaded.refuse(label, str(missing) % {"field": text_of(row, "field")})
            else:
                sent.append({"field_id": field, "value": text_of(row, "value")})
        if not sent:
            return
        try:
            with required_left_out():
                call(self.ctx, self.update, id=record, field_values=sent)
        except (OperationError, ValidationError) as exc:
            self.loaded.failed += len(sent) - 1
            self.loaded.refuse(label, reason(exc))
            return
        self.loaded.created += [f"{record}:{value['field_id']}" for value in sent]
