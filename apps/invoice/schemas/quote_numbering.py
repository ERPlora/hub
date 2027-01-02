"""Schemas of the quotes' numbering: what it is this year and changing its prefix or its format."""

from typing import Annotated

from ninja import Field, Schema
from pydantic import AfterValidator

from apps.invoice.models_quote import FORMAT_MAX_LENGTH, PREFIX_MAX_LENGTH
from apps.invoice.schemas.fields import _text
from apps.invoice.schemas.series import _format, _prefix


def _optional_format(value: str | None) -> str | None:
    return None if value is None else _format(value)


class QuoteNumberingGetIn(Schema):
    """This year's numbering of the quotes."""


class QuoteNumberingIn(Schema):
    """Only what is sent changes; it numbers the quotes made from now on."""

    prefix: Annotated[_text(PREFIX_MAX_LENGTH, min_length=1) | None, AfterValidator(_prefix)] = Field(
        None, description="What every number starts with, such as PRE or OF.", examples=["PRE"]
    )
    format: Annotated[_text(FORMAT_MAX_LENGTH) | None, AfterValidator(_optional_format)] = Field(
        None,
        description="The number's format, as an invoice series': with {year} and {seq} (or {seq:01d}…{seq:09d}), and "
        "{prefix}; empty for {prefix}-{year}-{seq:06d}.",
        examples=["{prefix}-{year}-{seq:04d}"],
    )


class QuoteNumberingPreviewIn(Schema):
    """What «Quote numbering» has typed, for the number the next quote would carry before it is saved."""

    prefix: Annotated[_text(PREFIX_MAX_LENGTH, min_length=1), AfterValidator(_prefix)] = Field(
        description="The prefix typed."
    )
    format: Annotated[_text(FORMAT_MAX_LENGTH), AfterValidator(_format)] = Field(
        "", description="The format typed; empty for {prefix}-{year}-{seq:06d}."
    )


class QuoteNumberingOut(Schema):
    year: int = Field(description="The year it numbers: this one.")
    prefix: str = Field(description="Text before the number, such as PRE.", examples=["PRE"])
    format: str = Field(description="Empty: {prefix}-{year}-{seq:06d}.")
    next_number: str = Field(
        description="The number the next quote of this year will carry.", examples=["PRE-2026-000013"]
    )
