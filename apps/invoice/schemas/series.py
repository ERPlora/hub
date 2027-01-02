"""Schemas of the numbering series: the list, one series, creating and changing one, and its next number.
"""

import re
from typing import Annotated, Any, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import AfterValidator, BeforeValidator, StringConstraints, field_validator, model_validator

from apps.invoice import fiscal
from apps.invoice.models import SERIES_CODE_MAX_LENGTH, SERIES_CODE_RE
from apps.invoice.schemas.fields import (
    A_SERIES,
    DIRECTION,
    EXAMPLE_SERIES_ID,
    NEXT_NUMBER,
    SEARCH,
    Direction,
    InvoiceTypeCode,
    Page,
    PageIn,
    _blank_to_none,
    _text,
)

FORMAT_INVALID = _(
    "The format needs the year ({year}) and a sequence placeholder ({seq} or {seq:01d}…{seq:09d}), and fits in "
    "one line of 60 characters without accents, symbols such as º or ª, or the signs \" ' < > =."
)
SERIES_CODE_INVALID = _(
    "Use only letters without accents, digits, hyphens (-) and underscores (_), starting with a letter or a digit."
)
PREFIX_INVALID = _(
    "The prefix is written without accents or symbols such as º or ª (letters, digits, spaces and - / . _)."
)
WHICH_SERIES = _("Say which series: its id, or its code.")


def _upper_code(value: Any) -> Any:
    return value.strip().upper() if isinstance(value, str) else value


def _series_code(value: str) -> str:
    # Its own message, as the format's: pydantic's pattern would say only «Enter a valid value.»
    if not re.fullmatch(SERIES_CODE_RE, value):
        raise ValueError(str(SERIES_CODE_INVALID))
    return value


SeriesCode = Annotated[
    str,
    StringConstraints(min_length=1, max_length=SERIES_CODE_MAX_LENGTH),
    BeforeValidator(_upper_code),
    AfterValidator(_series_code),
    # The shape stays in the OpenAPI and in the assistant's tool, as when the pattern checked it.
    Field(json_schema_extra={"pattern": SERIES_CODE_RE}),
]


def _format(value: str) -> str:
    text = value.strip()
    if text and not fiscal.format_is_valid(text):
        raise ValueError(str(FORMAT_INVALID))
    return text


def _prefix(value: str | None) -> str | None:
    # NumSerieFactura admits printable ASCII only, without " ' < = > (and no tab: one line).
    if value is not None and not fiscal.is_number_text(value):
        raise ValueError(str(PREFIX_INVALID))
    return value


class SeriesListIn(PageIn):
    """The numbering series."""

    search: str | None = Field(
        None, max_length=120, description=SEARCH + " Code or name.", examples=["FACT"]
    )
    code: str | None = Field(
        None, max_length=SERIES_CODE_MAX_LENGTH, description="Only this code.", examples=["FACT"]
    )
    invoice_type: InvoiceTypeCode | None = Field(None, description="Only this type.", examples=["F1"])
    year: int | None = Field(None, ge=2000, le=2999, description="Only this year.", examples=[2026])
    is_active: bool | None = Field(
        None, description="True: active ones only; false: inactive ones only.", examples=[True]
    )
    is_default: bool | None = Field(None, description="True: the default ones only.", examples=[True])
    sort: Literal[
        "code",
        "name",
        "invoice_type",
        "year",
        "current_number",
        "prefix",
        "is_active",
        "is_default",
    ] = Field("year", description="Column to sort by.", examples=["year"])
    dir: Direction = Field("desc", description=DIRECTION, examples=["desc"])


class SeriesCreateIn(Schema):
    code: SeriesCode = Field(
        description="Code of the series: capitals, digits, hyphen, underscore (TICKET, FACT, RECT…).", examples=["CAT"]
    )
    name: _text(120) = Field("", description="Name of the series.", examples=["Catering invoices"])
    invoice_type: InvoiceTypeCode = Field(
        description="Type of the documents it numbers: F1, F2, F3 or R1–R5.", examples=["F1"]
    )
    year: int = Field(ge=2000, le=2999, description="Year it numbers.", examples=[2026])
    prefix: _text(20) = Field(
        "", description="Text before the number; empty = the code.", examples=["CAT"]
    )
    format: str = Field(
        "",
        max_length=fiscal.FORMAT_MAX_LENGTH,
        description="Number template with {prefix}, {code}, {year}, {seq} or {seq:01d}…{seq:09d}; empty = "
        "PREFIX-YYYY-NNNNNN.",
        examples=["{prefix}-{year}-{seq:04d}"],
    )
    next_number: int = Field(
        1,
        ge=1,
        title=NEXT_NUMBER,
        description="The number its first document takes (to continue another system).",
        examples=[1],
    )
    is_active: bool = Field(True, description="Offered when issuing by hand.", examples=[True])
    is_default: bool = Field(
        False, description="The series a manual invoice proposes; one per year.", examples=[False]
    )

    @field_validator("format")
    @classmethod
    def _valid_format(cls, value: str) -> str:
        return _format(value)

    @field_validator("prefix")
    @classmethod
    def _valid_prefix(cls, value: str) -> str:
        return _prefix(value)


class SeriesUpdateIn(Schema):
    series_id: UUID = Field(description="Id of the series.", json_schema_extra=A_SERIES, examples=[EXAMPLE_SERIES_ID])
    name: _text(120) | None = Field(None, description="New name.", examples=["Catering invoices"])
    prefix: _text(20) | None = Field(
        None, description="New prefix (only while the series has numbered nothing); empty = the code.", examples=["CAT"]
    )
    format: str | None = Field(
        None,
        max_length=fiscal.FORMAT_MAX_LENGTH,
        description="New number template (only while the series has numbered nothing); empty = PREFIX-YYYY-NNNNNN.",
        examples=["{prefix}-{year}-{seq:04d}"],
    )
    next_number: int | None = Field(
        None,
        ge=1,
        title=NEXT_NUMBER,
        description="New first number (only while the series has numbered nothing).",
        examples=[318],
    )
    is_active: bool | None = Field(None, description="Offered when issuing by hand.", examples=[False])
    is_default: bool | None = Field(None, description="The default series of its year.", examples=[True])

    @field_validator("format")
    @classmethod
    def _valid_format(cls, value: str | None) -> str | None:
        return None if value is None else _format(value)

    @field_validator("prefix")
    @classmethod
    def _valid_prefix(cls, value: str | None) -> str | None:
        return _prefix(value)


class SeriesPeekIn(Schema):
    series_id: UUID | None = Field(None, description="Id of the series.", examples=[EXAMPLE_SERIES_ID])
    code: Annotated[
        _text(SERIES_CODE_MAX_LENGTH) | None, BeforeValidator(_blank_to_none)
    ] = Field(
        None, description="Code of the series instead of its id.", json_schema_extra={"name_of": "series_id"},
        examples=["FACT"]
    )
    year: int | None = Field(
        None,
        ge=2000,
        le=2999,
        description="Year of the series named by code; default this year.",
        examples=[2026],
    )

    @model_validator(mode="after")
    def _one_of_them(self):
        if self.series_id is None and not self.code:
            raise ValueError(str(WHICH_SERIES))
        return self


class SeriesPreviewIn(Schema):
    """What the edit window of a series has typed, for the number it would give before it is saved."""

    series_id: UUID = Field(description="Id of the series.")
    prefix: Annotated[_text(20), AfterValidator(_prefix)] = Field("", description="The prefix typed; empty = the code.")
    format: Annotated[str, AfterValidator(_format)] = Field(
        "", max_length=fiscal.FORMAT_MAX_LENGTH, description="The format typed; empty = PREFIX-YYYY-NNNNNN."
    )
    next_number: int = Field(ge=1, title=NEXT_NUMBER, description="The next number typed.")


class SeriesOut(Schema):
    id: UUID = Field(description="Id of the series.")
    code: str = Field(description="Code of the series (FACT, TICKET, RECT…).")
    name: str = Field(description="Its name as kept.")
    display_name: str = Field(
        description="Its name in the reader's language: a series created on its own reads translated."
    )
    invoice_type: InvoiceTypeCode = Field(description="Type of the documents it numbers: F1, F2, F3 or R1–R5.")
    year: int = Field(description="Year it numbers.")
    prefix: str = Field(description="Text before the number.")
    format: str = Field(
        description="Number template with {prefix}, {code}, {year} and {seq}; empty = PREFIX-YYYY-NNNNNN."
    )
    current_number: int = Field(description="The last number it handed out in its year; 0 before its first document.")
    next_number: str = Field(description="The number its next document will carry.")
    format_locked: bool = Field(
        description="Whether its prefix, format and next number are frozen because it has numbered a document."
    )
    is_active: bool = Field(description="Whether it is offered when issuing by hand.")
    is_default: bool = Field(description="Whether it is the series a manual invoice proposes in its year.")


class SeriesDetailOut(SeriesOut):
    """One series as the Series screen shows it, and how it is named outside its screen."""

    label: str = Field(
        description="How it is named outside its screen, in the reader's language: its code, its year and its name "
        "(e.g. «FACT · 2026 · Invoices»)."
    )


class SeriesPeekOut(Schema):
    series_id: UUID = Field(description="Id of the series.")
    code: str = Field(description="Code of the series.")
    year: int = Field(description="Year of the series.")
    next_sequence: int = Field(description="The number within the series its next document will take.")
    next_number: str = Field(
        description="The number its next document will carry, written with its format; NOT reserved."
    )
    format_locked: bool = Field(
        description="Whether its prefix, format and next number are frozen because it has numbered a document."
    )


SeriesPage = Page[SeriesOut]
