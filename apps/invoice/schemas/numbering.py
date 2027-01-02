"""Schemas of the year's numbering: whether it is set up, its gaps and the numbers it gave.
"""

import datetime as dt
from uuid import UUID

from ninja import Field, Schema

from apps.invoice.models import SERIES_CODE_MAX_LENGTH
from apps.invoice.schemas.fields import SEARCH, InvoiceTypeCode, Page, PageIn


class NumberingStatusIn(Schema):
    """Whether this year's numbering is set up."""


class GapsIn(PageIn):
    code: str | None = Field(
        None, max_length=SERIES_CODE_MAX_LENGTH, description="Only this series code.", examples=["TICKET"]
    )
    year: int | None = Field(None, ge=2000, le=2999, description="Only this year.", examples=[2026])


class AllocationsIn(PageIn):
    search: str | None = Field(
        None, max_length=120, description=SEARCH + " Number or series code.", examples=["FACT-2026-000045"]
    )
    code: str | None = Field(
        None, max_length=SERIES_CODE_MAX_LENGTH, description="Only this series code.", examples=["FACT"]
    )
    year: int | None = Field(None, ge=2000, le=2999, description="Only this year.", examples=[2026])


class NumberingStatusOut(Schema):
    fiscal_year: int = Field(description="The year it looks at: this one.", examples=[2026])
    ordinary_series: int = Field(description="How many ordinary series (F1, F2, F3) the year has.")
    rectifying_series: int = Field(description="How many rectifying series (R1–R5) the year has.")
    default_series: int = Field(description="How many of the year's series are the default one (one at most).")
    total_series: int = Field(description="How many series the year has in all.")
    configured: bool = Field(
        description="This year has an ordinary series and a rectifying one.", examples=[True]
    )


class GapOut(Schema):
    series_code: str = Field(description="Code of the series with the gap.")
    year: int = Field(description="Year of the series.")
    after_sequence: int = Field(description="The last number recorded before the gap.")
    missing_from: int = Field(description="The first number missing.")
    next_recorded: int = Field(description="The first number recorded after the gap.")
    missing_count: int = Field(description="How many numbers are missing in the stretch.")


class AllocationOut(Schema):
    series_code: str = Field(description="Code of the series that handed the number out.")
    year: int = Field(description="Year of the series.")
    sequence: int = Field(description="The number within its series and year.")
    number: str = Field(description="The number as written on the document, such as FACT-2026-000045.")
    invoice_id: UUID = Field(description="Id of the invoice that carries it.")
    invoice_type: InvoiceTypeCode = Field(description="Type of that invoice: F1, F2 (ticket), F3 or R1–R5.")
    issued_at: dt.datetime = Field(
        description="When that invoice was issued: date and time, ISO 8601 with its UTC offset."
    )


GapPage = Page[GapOut]
AllocationPage = Page[AllocationOut]
