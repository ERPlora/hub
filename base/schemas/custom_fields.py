"""Schemas of the fields a business adds to its records (``base.record_field.*``) and of their values on a record."""

from typing import Annotated, Any, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints, ValidationInfo, field_validator

from base.printable_text import PRINTABLE
from base.schemas.assistant import IN_OWN_WORDS, names, unless_given

#: The largest value of the column behind ``sort_order`` (int4): beyond, a 422.
INT4_MAX = 2_147_483_647
FIELD_REF_MISSING = _("Give the field's id or its name.")
OPTIONS_MISSING = _("Add at least one option.")
CUSTOM_FIELD = gettext_noop("Custom field")
ENTITY = "The records it is a field of, as base.record_field.entities names them (customer.customer: the customers)."

A_FIELD = names("base.record_field.detail")
A_FIELD_SAID = names("base.record_field.find", by="field", as_said=True)
#: The records a field is of, and its value, said on a write's card as their screens say them.
AN_ENTITY = names("base.record_field.entity", by="entity", name=("label",))
A_VALUE = names("base.record_field.value", by="value", name=("label",), within=("field_id",), as_said=True)

FieldType = Annotated[
    Literal["text", "number", "date", "boolean", "select", "textarea"],
    Field(json_schema_extra={"choices_of": "base.custom_field_type"}),
]


def _text(max_length: int, min_length: int = 0) -> Any:
    return Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length), PRINTABLE
    ]


Options = Annotated[
    list[Annotated[str, StringConstraints(max_length=100), PRINTABLE, Field(json_schema_extra=IN_OWN_WORDS)]],
    Field(max_length=100),
]


def _clean(options: list[str]) -> list[str]:
    """The options trimmed, without empties or repeats."""
    return list(dict.fromkeys(option.strip() for option in options if option.strip()))


class CustomFieldListIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{"entity": "customer.customer", "is_active": True}]})

    entity: str | None = Field(None, max_length=80, description=f"Only the fields of these records. {ENTITY}")
    search: str | None = Field(None, max_length=200, description="Text to look for in the name.")
    field_type: FieldType | None = Field(None, description="Only fields of this type.")
    is_required: bool | None = Field(None, description="Only required (true) or optional (false) fields.")
    is_active: bool | None = Field(None, description="Only active (true) or inactive (false) fields.")
    sort: Literal["name", "field_type", "is_required", "sort_order", "is_active"] = Field(
        "name", description="The column to order by; ties go by their place on the record and then by name."
    )
    descending: bool = Field(False, description="Order from the highest to the lowest (Z to A).")
    limit: int = Field(50, ge=1, le=100, description="How many rows to return, at most 100.")
    offset: int = Field(0, ge=0, description="How many rows to skip, to read the next pages.")


class CustomFieldShape(Schema):
    """A field, whatever the records it is of."""

    name: _text(100, 1) = Field(description="The field's name, unique among the active fields of those records.")
    field_type: FieldType = Field(
        "text", description="Its type: text, number, date, boolean, select or textarea."
    )
    options: Options = Field([], validate_default=True, description="The choices of a select field.")
    is_required: bool = Field(False, description="Whether every record must have a value when saved in full.")
    sort_order: int = Field(0, ge=0, le=INT4_MAX, description="Its place on the record, lowest first.")

    @field_validator("options")
    @classmethod
    def _check_options(cls, value: list[str], info: ValidationInfo) -> list[str]:
        """A select needs its options; the other types have none."""
        kept = _clean(value)
        field_type = info.data.get("field_type")
        if field_type == "select" and not kept:
            raise ValueError(OPTIONS_MISSING)
        return kept if field_type in (None, "select") else []


class CustomFieldIn(CustomFieldShape):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"entity": "customer.customer", "name": "Hair type", "field_type": "select",
                 "options": ["Fine", "Normal", "Thick"]}
            ]
        }
    )

    entity: _text(80, 1) = Field(description=ENTITY, json_schema_extra=AN_ENTITY)


class CustomFieldRefIn(Schema):
    """A field by its ``id`` or by its name (``field``); the id wins."""

    model_config = ConfigDict(json_schema_extra={"examples": [{"field": "Hair type"}]})

    id: UUID | None = Field(None, title=CUSTOM_FIELD, description="The field's id.", json_schema_extra=A_FIELD)
    field: _text(200) | None = Field(
        None,
        validate_default=True,
        title=CUSTOM_FIELD,
        description="The field's current name, when the id is not known.",
        json_schema_extra={"name_of": "id", **unless_given(A_FIELD_SAID, "id")},
    )

    @field_validator("field")
    @classmethod
    def _named(cls, value: str | None, info: ValidationInfo) -> str | None:
        if info.data.get("id") is None and not (value or "").strip():
            raise ValueError(FIELD_REF_MISSING)
        return value


class CustomFieldPatchIn(CustomFieldRefIn):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"field": "Hair type", "options": ["Fine", "Normal", "Thick", "Curly"]}]}
    )

    name: _text(100, 1) | None = Field(None, description="The new name.")
    field_type: FieldType | None = Field(None, description="The new type; not possible once records have values.")
    options: Options | None = Field(None, description="The new choices of a select field.")
    is_required: bool | None = Field(None, description="Whether it is required.")
    sort_order: int | None = Field(None, ge=0, le=INT4_MAX, description="The new place on the record.")
    is_active: bool | None = Field(None, description="Whether the field is shown on the records.")

    @field_validator("options")
    @classmethod
    def _check_options(cls, value: list[str] | None) -> list[str] | None:
        # The type may come from the stored field: the service checks a select keeps an option.
        return None if value is None else _clean(value)


class CustomFieldRow(Schema):
    id: UUID = Field(description="The field's id.")
    entity: str = Field(description=ENTITY)
    name: str = Field(description="Name.")
    field_type: FieldType = Field(description="Type.")
    options: list[str] = Field(description="The choices of a select field.")
    is_required: bool = Field(description="Whether it is required.")
    sort_order: int = Field(description="Place on the record.")
    is_active: bool = Field(description="Whether it is shown on the records.")


class CustomFieldPage(Schema):
    rows: list[CustomFieldRow] = Field(description="The rows of this page.")
    total: int = Field(description="How many rows match, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="How many rows were skipped.")


class CustomFieldDeletedOut(Schema):
    id: UUID = Field(description="The id of what was deleted.")


class CustomFieldEntitiesIn(Schema):
    """The records of the apps that are on."""


class CustomFieldEntityOut(Schema):
    entity: str = Field(description="The records, as a field names them: customer.customer.")
    label: str = Field(description="What their screen calls them.")


class CustomFieldEntitiesOut(Schema):
    entities: list[CustomFieldEntityOut] = Field(description="The records that take custom fields.")


class CustomFieldEntityIn(Schema):
    entity: str = Field(max_length=80, description="The records, as a field names them: customer.customer.")


class CustomFieldEntityNameOut(Schema):
    entity: str = Field(description="The records, as a field names them.")
    label: str | None = Field(description="What their screen calls them; none for records the person cannot see.")


class CustomFieldValueSaidIn(Schema):
    field_id: UUID = Field(description="The field's id.")
    value: str = Field(max_length=10000, description="The value as a write takes it: true/false, a number, a date…")


class CustomFieldValueSaidOut(Schema):
    label: str | None = Field(description="The value as the record shows it; none when it shows it as written.")


# ── The values, on the record ──


class CustomFieldValueIn(Schema):
    field_id: UUID = Field(title=CUSTOM_FIELD, description="The field's id.", json_schema_extra=A_FIELD)
    value: _text(10000) = Field(
        description="The value as text: a number, a date YYYY-MM-DD, true/false, one of a select's options, "
        "or empty to clear it.",
        json_schema_extra={**IN_OWN_WORDS, **A_VALUE},
    )


#: What the form of a record gives of them, on its create or its change: absent for whatever is not that form.
FormFieldValues = Annotated[
    list[CustomFieldValueIn] | None,
    Field(
        max_length=200,
        title=gettext_noop("Custom fields"),
        description="The custom fields' values; the ones not sent stay as they are. When sent, every required field must "
        "end up with a value.",
    ),
]


class CustomFieldValueOut(Schema):
    field_id: UUID = Field(description="The field's id.")
    name: str = Field(description="The field's name.")
    field_type: FieldType = Field(description="The field's type.")
    options: list[str] = Field(description="The choices of a select field.")
    is_required: bool = Field(description="Whether the field is required.")
    sort_order: int = Field(description="The field's place on the record.")
    value: str = Field(description="The record's value; empty when unset.")


class CustomFieldFiltersIn(Schema):
    """What the list of records that take custom fields takes besides its own filters."""

    field_filters: list[str] = Field(
        [],
        max_length=20,
        description="Only records with these values in the custom fields that are a choice or a yes or no, each as "
        "<field id>:<value> (an option, true or false); the ids are in base.record_field.list.",
    )


class CustomFieldsOnRow(Schema):
    """What a row of that list brings besides its own columns."""

    field_values: dict[str, str] = Field(
        default_factory=dict, description="Its value in each active custom field that has one, by the field's id."
    )


class FieldValueOfCopyIn(CustomFieldShape):
    """A record's value of an active custom field of a separate copy of the business: the field's id there, the field as
    its create takes it, and the value."""

    id: UUID | None = Field(None, description="The field's id in the copy.")
    value: _text(10000) = Field(description="The record's value, as text.")


class CustomFieldValuesIn(Schema):
    entity: str = Field(max_length=80, description=ENTITY)
    limit: int = Field(50, ge=1, le=100, description="How many values to return, at most 100.")
    offset: int = Field(0, ge=0, description="How many values to skip, to read the next pages.")


class CustomFieldValueRow(Schema):
    record: dict[str, str] = Field(description="What tells the record: its name, its phone…")
    field: str = Field(description="The field's name.")
    value: str = Field(description="What the record keeps in it.")


class CustomFieldValuesOut(Schema):
    rows: list[CustomFieldValueRow] = Field(description="The values of this page.")
    total: int = Field(description="How many values there are, across every page.")
