"""The calculation of the tax of an amount (TAX-F18)."""

import datetime as dt
from decimal import Decimal
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.tax.schemas.fields import OPERATION_CLASS, TAX_TYPE, OperationClass, TaxType
from apps.tax.schemas.jurisdiction import COUNTRY, REGION, OptionalCountry, OptionalRegion, _RegionOfTheCountry
from apps.tax.schemas.references import CATEGORY_REF, ITS_TAX_CATEGORY, CategoryRef

#: Bounds of an amount in cents (± 10 000 million euros): far beyond any sale, and exact in Decimal.
MAX_AMOUNT = 10**12


class CalculateIn(_RegionOfTheCountry, Schema):
    """An amount in cents of a category; ``date`` defaults to the business's today."""

    amount: int = Field(
        ge=-MAX_AMOUNT,
        le=MAX_AMOUNT,
        description="The amount in whole cents of the business's currency (1250 = 12.50), with or without the tax as "
        "tax_included says.",
        json_schema_extra={"money": True},
        examples=[1250],
    )
    tax_category_key: CategoryRef = Field(description=CATEGORY_REF, examples=["restaurant.food"])
    country_code: OptionalCountry = Field(
        None,
        description=COUNTRY + " Empty = the business's country and region (a region may have a tax of its own, "
        "as IGIC in the Canary Islands); naming one asks for that country alone, with the region given.",
        examples=["ES"],
    )
    region_code: OptionalRegion = Field(
        None, description=REGION + " Empty with no country = the business's."
    )
    date: dt.date | None = Field(
        None,
        description="The day of the operation (YYYY-MM-DD); empty = today in the business's time zone.",
        examples=["2026-03-14"],
    )
    tax_included: bool = Field(
        False, description="True if the amount already includes the tax (a menu price).", examples=[True]
    )
    allow_missing_rate: bool = Field(
        False,
        description="True to get 0 % when no rule applies; otherwise that is an error, never a guess.",
        examples=[False],
    )


class ComponentOut(Schema):
    rule_id: UUID = Field(
        description="The rule of this component (the root, or one of its components).", examples=["0194f3a4-5d2c-7a18-b3e6-9c0f1a8d4e27"]
    )
    label: str = Field(description="Its label, or its tax type.", examples=["vat"])
    tax_type: TaxType = Field(description=TAX_TYPE, examples=["vat"])
    rate_pct: Decimal = Field(description="Its rate in %.", examples=["10.00"])
    base: int = Field(
        description="The taxable base (tax excluded), in cents.", json_schema_extra={"money": True}, examples=[1136]
    )
    tax: int = Field(description="Its quota, in cents.", json_schema_extra={"money": True}, examples=[114])


class CalculationOut(Schema):
    """Money in whole cents; the rest is the snapshot a sale line freezes, and the qualification."""

    base: int = Field(
        description="The taxable base (tax excluded), in cents.", json_schema_extra={"money": True}, examples=[1136]
    )
    tax: int = Field(description="The tax, in cents.", json_schema_extra={"money": True}, examples=[114])
    total: int = Field(
        description="Base plus tax, in cents: what is charged.", json_schema_extra={"money": True}, examples=[1250]
    )
    tax_category_key: str = Field(
        description="The key of the category.", json_schema_extra=ITS_TAX_CATEGORY, examples=["restaurant.food"]
    )
    tax_rate_pct: Decimal = Field(description="The combined rate in %.", examples=["10.00"])
    tax_country_code: str = Field(description=COUNTRY, examples=["ES"])
    tax_region_code: str | None = Field(description=REGION)
    tax_rule_id: UUID | None = Field(
        description="The root rule applied; empty when 0 % was allowed.", examples=["0194f3a4-5d2c-7a18-b3e6-9c0f1a8d4e27"]
    )
    tax_kind: str = Field(description="The tax family declared (the root's).", examples=["vat"])
    tax_operation_class: OperationClass = Field(description=OPERATION_CLASS, examples=["subject"])
    tax_regime_key: str = Field(description="The regime code (01 = general).", examples=["01"])
    tax_exempt_reason: str = Field(
        description="The exemption cause, on an exempt operation; empty otherwise.", examples=[""]
    )
    tax_included: bool = Field(description="Whether the amount included the tax.", examples=[True])
    source: Literal["rule", "fallback_zero"] = Field(
        description="rule, or fallback_zero when 0 % was allowed.", examples=["rule"]
    )
    date: dt.date = Field(description="The day the rule was resolved for (YYYY-MM-DD).", examples=["2026-03-14"])
    components: list[ComponentOut] = Field(
        description="One entry per component: the root, then its components."
    )
