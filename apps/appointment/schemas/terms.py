"""What each offered service costs and lasts booked with no professional chosen, for a page that shows the catalog."""

from uuid import UUID

from ninja import Field, Schema

from apps.appointment.schemas.fields import Page, PageIn
from apps.service.schemas.catalog import PricingType


class ServiceTermsIn(PageIn):
    """A page of the offered services, by name."""


class ServiceTermsRow(Schema):
    id: UUID = Field(description="The service's id.")
    price: int = Field(
        description="In cents: whoever does it charges it, or the lowest of what they charge.",
        json_schema_extra={"money": True},
    )
    pricing_type: PricingType = Field(
        description="How it is priced; from (a minimum) when it depends on who does it.",
        json_schema_extra={"choices_of": "service.pricing_type"},
    )
    duration_minutes: int = Field(description="How long whoever does it takes; the service's when they differ.")


class ServiceTermsPage(Page[ServiceTermsRow]):
    pass
