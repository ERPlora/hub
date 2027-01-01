"""Schemas of the services of the catalog: their lists, writing one or several, and what the till reads."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import ConfigDict, model_validator

from apps.service.schemas.fields import (
    A_CATEGORY,
    A_SERVICE_CATEGORY_SAID,
    EX_CATEGORY,
    EX_CATEGORY_ID,
    EX_SERVICE,
    TAX_CATEGORY,
    Buffer,
    Cents,
    Code,
    In,
    LongText,
    Minutes,
    Name,
    Order,
    Page,
    PageIn,
    Said,
    ServiceRefIn,
)
from apps.tax.schemas.references import A_TAX_CATEGORY, ITS_TAX_CATEGORY
from base.attempt_key import AttemptIn
from base.schemas.custom_fields import CustomFieldFiltersIn, CustomFieldsOnRow, CustomFieldValueOut, FormFieldValues
from base.sensitive import COSTS

#: Services of one bulk create, as the old module (500).
MAX_BULK = 500
PRICE_RANGE_UPSIDE_DOWN = _("The minimum price cannot be above the maximum price.")
#: The documentation's example tax category: the generic one of services.
EX_TAX_CATEGORY = "service.generic"

D_PRICING = (
    "fixed (its price), hourly, from or variable (the till asks the amount, the price is a suggestion) or free."
)
D_PRICE = (
    "Price in cents (minor units of the business's currency); Sales charges it with or without VAT, as its setting "
    "«Prices include VAT» says."
)
D_MIN_PRICE = "Lowest price of a 'from' or 'variable' service, in cents; null = none."
D_MAX_PRICE = "Highest price of a 'from' or 'variable' service, in cents; null = none."
D_STATUS = (
    "active (offered, with a tax category), unconfigured (offered, no tax category: cannot be charged) or archived "
    "(no longer offered)."
)
D_CATEGORY_ID = "Its service category's id; null = no category."
D_CATEGORY_NAME = "Its service category's name; null = no category."
D_TAX_CATEGORY_ID = "Its tax category's id (Taxes app); null = none yet, so it cannot be charged."
D_TAX_CATEGORY_KEY = "Its tax category's key (Taxes app), such as «service.generic»; null = none yet."
D_DURATION = "Duration in minutes."
D_BUFFER = "Minutes the professional is kept free after each appointment of it, to clean or get ready."
D_BOOKABLE = "Whether the diary may book it."
D_ONLINE = "Whether it may be booked online."
D_NEEDS_TAX = "No live tax category: it cannot be charged until it has one."

PricingType = Literal["fixed", "hourly", "from", "variable", "free"]
ServiceStatus = Literal["active", "unconfigured", "archived"]
ServiceSort = Literal[
    "name",
    "-name",
    "category_name",
    "-category_name",
    "pricing_type",
    "-pricing_type",
    "price",
    "-price",
    "duration_minutes",
    "-duration_minutes",
    "status",
    "-status",
    "created_at",
    "-created_at",
]


class ServiceListIn(PageIn, CustomFieldFiltersIn):
    search: str | None = Field(
        None, max_length=200, description="Part of the name, the category, the SKU or a text custom field.", examples=["cut"]
    )
    name: str | None = Field(None, max_length=200, description="Part of the name.", examples=["blow-dry"])
    category_id: UUID | None = Field(
        None, description="Only the services of this category.", examples=[EX_CATEGORY_ID]
    )
    category: str | None = Field(
        None,
        max_length=200,
        description="Only the services of the category with this name.",
        examples=[EX_CATEGORY],
    )
    pricing_type: PricingType | None = Field(
        None, description="Only this pricing: fixed, hourly, from, variable or free.", examples=["fixed"]
    )
    price_min: Cents | None = Field(
        None, description="Lowest price, in cents (minor units of the business's currency).", examples=[1500]
    )
    price_max: Cents | None = Field(
        None, description="Highest price, in cents (minor units of the business's currency).", examples=[4000]
    )
    duration_min: int | None = Field(None, ge=0, description="Shortest duration, in minutes.", examples=[30])
    duration_max: int | None = Field(None, ge=0, description="Longest duration, in minutes.", examples=[60])
    status: ServiceStatus | None = Field(
        None,
        description="active (offered, with a tax category), unconfigured (offered, no tax category: cannot be "
        "charged) or archived (no longer offered). Without it, every offered service.",
        examples=["unconfigured"],
    )
    sort: ServiceSort = Field("name", description="Order; a leading '-' reverses it.", examples=["-price"])


class ServiceForSaleIn(PageIn):
    search: str | None = Field(None, max_length=200, description="Part of the name.", examples=["manicure"])
    category_id: UUID | None = Field(
        None, description="Only the services of this category.", examples=[EX_CATEGORY_ID]
    )


class ServiceIn(In):
    """A new service; what it does not say takes the settings (duration, buffer after, online booking, tax category)."""

    name: Name = Field(
        description="The service's name, as the diary, the till and the ticket show it.", examples=[EX_SERVICE]
    )
    tax_category_key: Code | None = Field(
        None,
        title=TAX_CATEGORY,
        description="Key of the tax category (Taxes app) the service is charged with; without it, the settings' "
        "default tax category. With neither, the service is refused: give it the one the other services share, or "
        "ask for it.",
        json_schema_extra=A_TAX_CATEGORY,
        examples=[EX_TAX_CATEGORY],
    )
    pricing_type: PricingType = Field(
        "fixed",
        description="fixed (its price), hourly, from or variable (the till asks the amount, the price is a "
        "suggestion) or free.",
        examples=["fixed"],
    )
    price: Cents = Field(
        description="Price in cents (minor units of the business's currency); 0 for a free service.", examples=[2500]
    )
    min_price: Cents | None = Field(
        None,
        description="Lowest price of a 'from' or 'variable' service, in cents (minor units of the business's currency).",
        examples=[3500],
    )
    max_price: Cents | None = Field(
        None,
        description="Highest price of a 'from' or 'variable' service, in cents (minor units of the business's currency).",
        examples=[6000],
    )
    cost: Cents = Field(
        0, description="Internal cost in cents (minor units of the business's currency).", json_schema_extra=COSTS,
        examples=[400],
    )
    duration_minutes: Minutes | None = Field(
        None, description="Duration in minutes; without it, the settings' default.", examples=[45]
    )
    buffer_after: Buffer | None = Field(
        None,
        description="Minutes the professional is kept free after each appointment of it, to clean or get ready; "
        "without it, the settings' default buffer.",
        examples=[10],
    )
    max_capacity: int = Field(
        1, ge=1, le=1000, description="How many customers one slot serves."
    )
    category_id: UUID | None = Field(None, description="Its service category, by id.", json_schema_extra=A_CATEGORY)
    category: Said | None = Field(
        None, description="Its service category, by name.", json_schema_extra=A_SERVICE_CATEGORY_SAID,
        examples=[EX_CATEGORY],
    )
    description: LongText = Field(
        "", description="Free description.", examples=["Wash, cut and blow-dry, with a styling product to finish."]
    )
    short_description: LongText = Field("", description="A one-line description.", examples=["Cut and style"])
    is_bookable: bool = Field(True, description="Whether the diary may book it.")
    requires_confirmation: bool = Field(
        False, description="Whether a booking of it waits for confirmation."
    )
    allow_online_booking: bool | None = Field(
        None,
        description="Whether it may be booked online; without it, the settings' default.",
    )
    sort_order: Order = Field(0, description="Order in the lists (lowest first).")
    is_featured: bool = Field(False, description="Whether it is highlighted.")
    sku: Code = Field("", description="Its own code, if it has one.", examples=["CUT-01"])
    barcode: Code = Field("", description="Its barcode, if it has one.")
    notes: LongText = Field("", description="Internal notes.")

    @model_validator(mode="after")
    def _range(self):
        if (
            self.min_price is not None
            and self.max_price is not None
            and self.min_price > self.max_price
        ):
            raise ValueError(str(PRICE_RANGE_UPSIDE_DOWN))
        return self


class ServiceCreateIn(AttemptIn, ServiceIn):
    field_values: FormFieldValues = None


class ServicePatchIn(ServiceRefIn):
    """Only the fields sent change. ``null`` empties the category and the minimum and maximum prices.

    Archiving and restoring are their own operations: ``is_active`` is not a field.
    """

    name: Name | None = Field(None, description="New name.", examples=["Haircut and blow-dry (long hair)"])
    tax_category_key: Code | None = Field(
        None, title=TAX_CATEGORY, description="Key of the new tax category; it cannot be emptied.", json_schema_extra=A_TAX_CATEGORY
    )
    pricing_type: PricingType | None = Field(None, description="New pricing.", examples=["from"])
    price: Cents | None = Field(
        None, description="New price in cents (minor units of the business's currency).", examples=[2800]
    )
    min_price: Cents | None = Field(
        None, description="New lowest price in cents (minor units of the business's currency); null removes it."
    )
    max_price: Cents | None = Field(
        None, description="New highest price in cents (minor units of the business's currency); null removes it."
    )
    cost: Cents | None = Field(None, description="New cost in cents (minor units of the business's currency).", json_schema_extra=COSTS)
    duration_minutes: Minutes | None = Field(None, description="New duration in minutes.", examples=[50])
    buffer_after: Buffer | None = Field(
        None, description="New buffer after each appointment, in minutes."
    )
    max_capacity: int | None = Field(None, ge=1, le=1000, description="New capacity.")
    category_id: UUID | None = Field(
        None, description="New category by id; null leaves it without a category.", json_schema_extra=A_CATEGORY
    )
    category: Said | None = Field(None, description="New category by name.", json_schema_extra=A_SERVICE_CATEGORY_SAID)
    description: LongText | None = Field(None, description="New description.")
    short_description: LongText | None = Field(
        None, description="New one-line description."
    )
    is_bookable: bool | None = Field(None, description="Whether the diary may book it.")
    requires_confirmation: bool | None = Field(
        None, description="Whether a booking waits for confirmation."
    )
    allow_online_booking: bool | None = Field(
        None, description="Whether it may be booked online."
    )
    sort_order: Order | None = Field(None, description="New order.")
    is_featured: bool | None = Field(None, description="Whether it is highlighted.")
    sku: Code | None = Field(None, description="New code.")
    barcode: Code | None = Field(None, description="New barcode.")
    notes: LongText | None = Field(None, description="New internal notes.")
    field_values: FormFieldValues = None


class ServiceBulkIn(In):
    services: list[ServiceIn] = Field(
        min_length=1,
        max_length=MAX_BULK,
        description="The services to create (up to 500): all of them or none, each one as service.service.create takes it.",
        examples=[
            [
                {"name": "Beard trim", "price": 1200, "duration_minutes": 20, "tax_category_key": EX_TAX_CATEGORY},
                {"name": "Root colour", "price": 3500, "duration_minutes": 60, "category": "Colour"},
            ]
        ],
    )


class ServiceOut(Schema):
    id: UUID = Field(description="The service's id.")
    name: str = Field(description="The service's name, as the diary, the till and the ticket show it.")
    description: str = Field(description="Free description; empty for none.")
    short_description: str = Field(description="A one-line description; empty for none.")
    category_id: UUID | None = Field(description=D_CATEGORY_ID)
    category_name: str | None = Field(description=D_CATEGORY_NAME)
    pricing_type: PricingType = Field(description=D_PRICING)
    price: int = Field(description=D_PRICE, json_schema_extra={"money": True})
    min_price: int | None = Field(description=D_MIN_PRICE, json_schema_extra={"money": True})
    max_price: int | None = Field(description=D_MAX_PRICE, json_schema_extra={"money": True})
    cost: int | None = Field(description="Internal cost in cents; null for whoever does not see the costs.", json_schema_extra={"money": True, **COSTS})
    duration_minutes: int = Field(description=D_DURATION)
    buffer_after: int = Field(description=D_BUFFER)
    max_capacity: int = Field(description="How many customers one slot serves.")
    is_bookable: bool = Field(description=D_BOOKABLE)
    requires_confirmation: bool = Field(description="Whether a booking of it waits for confirmation.")
    allow_online_booking: bool = Field(description=D_ONLINE)
    sort_order: int = Field(description="Order in the lists (lowest first).")
    is_featured: bool = Field(description="Whether it is highlighted.")
    sku: str = Field(description="Its own code; empty for none.")
    barcode: str = Field(description="Its barcode; empty for none.")
    notes: str = Field(description="Internal notes; empty for none.")
    tax_category_id: UUID | None = Field(description=D_TAX_CATEGORY_ID)
    tax_category_key: str | None = Field(description=D_TAX_CATEGORY_KEY)
    tax_category_name: str | None = Field(description="Its tax category's name, as Taxes shows it; null = none yet.")
    needs_tax_setup: bool = Field(description=D_NEEDS_TAX)
    status: ServiceStatus = Field(description=D_STATUS)
    is_active: bool = Field(description="False once it is archived.")
    archived_at: datetime | None = Field(description="When it was archived (ISO 8601, with its time zone); null = offered.")
    image: str = Field(
        description="Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, "
        "or empty."
    )
    image_url: str = Field(description="Where the Hub serves its image; empty: it has none (show its initials).")
    created_at: datetime = Field(description="When it was created (ISO 8601, with its time zone).")
    updated_at: datetime = Field(description="When it last changed (ISO 8601, with its time zone).")


class ServiceSaleOut(Schema):
    """What the till, the diary and WhatsApp read of an offered service."""

    id: UUID = Field(description="The service's id.")
    name: str = Field(description="The service's name, as the diary, the till and the ticket show it.")
    pricing_type: PricingType = Field(description=D_PRICING)
    price: int = Field(description=D_PRICE, json_schema_extra={"money": True})
    min_price: int | None = Field(description=D_MIN_PRICE, json_schema_extra={"money": True})
    max_price: int | None = Field(description=D_MAX_PRICE, json_schema_extra={"money": True})
    duration_minutes: int = Field(description=D_DURATION)
    buffer_after: int = Field(description=D_BUFFER)
    is_bookable: bool = Field(description=D_BOOKABLE)
    allow_online_booking: bool = Field(description=D_ONLINE)
    category_id: UUID | None = Field(description=D_CATEGORY_ID)
    category_name: str | None = Field(description=D_CATEGORY_NAME)
    tax_category_id: UUID | None = Field(description=D_TAX_CATEGORY_ID)
    tax_category_key: str | None = Field(description=D_TAX_CATEGORY_KEY, json_schema_extra=ITS_TAX_CATEGORY)
    needs_tax_setup: bool = Field(description=D_NEEDS_TAX)
    image: str = Field(
        description="Its image: catalog:<folder>/<name> of the shared library, file:<name> of a photo of its own, "
        "or empty."
    )
    image_url: str = Field(description="Where the Hub serves its image; empty: it has none (show its initials).")


class ServicesOut(Schema):
    created: int = Field(description="How many services were created.")
    ids: list[UUID] = Field(description="Their ids, in the order they were sent.")


class CatalogStatusOut(Schema):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"services": 24, "sellable_services": 22, "needs_tax_setup": 2}]}
    )

    services: int = Field(description="Offered services.")
    sellable_services: int = Field(
        description="Offered services with a live tax category: the ones that can be charged."
    )
    needs_tax_setup: int = Field(
        description="Offered services without a live tax category."
    )


class ServiceDetailOut(ServiceOut):
    """One service, with the business's own fields."""

    custom_fields: list[CustomFieldValueOut] = Field(description="The active custom fields with its values.")


class ServiceListRow(CustomFieldsOnRow, ServiceOut):
    """A service as the list shows it, with its custom fields for the download."""


ServicePage = Page[ServiceListRow]
ServiceSalePage = Page[ServiceSaleOut]
