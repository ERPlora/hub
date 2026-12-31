"""What a sheet asks of the tax categories of its items (``queries/category_rates.py``)."""

import datetime as dt
from decimal import Decimal

from ninja import Field, Schema

from apps.invoice.schemas.blocks import MAX_ROWS
from apps.tax.schemas.references import ITS_TAX_CATEGORY


class CategoryRatesIn(Schema):
    categories: list[str] = Field(default_factory=list, max_length=MAX_ROWS, description="The keys of the tax categories.")
    date: dt.date | None = Field(None, description="The document's date; today when left out.")


class CategoryRateOut(Schema):
    tax_category_key: str = Field(json_schema_extra=ITS_TAX_CATEGORY)
    tax_rate: Decimal | None = Field(description="Its rate that day, %; none when it has no rule that day.")
    surcharge_rate: Decimal = Field(description="Its equivalence surcharge that day, %, on top of the rate; 0 without one.")


class CategoryRatesOut(Schema):
    rates: list[CategoryRateOut]
