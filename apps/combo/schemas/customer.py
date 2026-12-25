"""The menus as a customer is shown them (``combo.combo.for_customer``), read by the public pages of other apps."""

from uuid import UUID

from ninja import Field, Schema

from apps.combo.schemas.fields import Page, PageIn
from apps.tax.schemas.references import ITS_TAX_CATEGORY
from base.allergens import AllergensOut


class ForCustomerIn(PageIn):
    limit: int = Field(50, ge=1, le=50, description="How many menus to return (1 to 50).")


class CustomerChoiceOut(AllergensOut):
    id: UUID
    product_id: UUID
    product_name: str
    price_delta: int = Field(description="What it adds to the price, as the customer pays it, in cents.", json_schema_extra={"money": True})
    tax_category_key: str | None = Field(
        description="The tax category its options are billed at in this menu.", json_schema_extra=ITS_TAX_CATEGORY
    )


class CustomerCourseOut(Schema):
    id: UUID
    name: str
    min_choices: int
    max_choices: int
    allow_repeat: bool
    options: list[CustomerChoiceOut]


class CustomerComboOut(Schema):
    id: UUID
    name: str
    price: int = Field(
        description="What the customer pays for it with the first choices on offer, in cents.", json_schema_extra={"money": True}
    )
    image_url: str = Field(description="Where the Hub serves its image; empty: none.")
    groups: list[CustomerCourseOut]


CustomerComboPage = Page[CustomerComboOut]
