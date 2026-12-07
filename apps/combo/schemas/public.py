"""The menus' public page (``combo.public.menu``, COMBO-F17): what a visitor without a session reads, and nothing of the
team's."""

from uuid import UUID

from ninja import Field, Schema

from base.allergens import AllergensOut


class NoIn(Schema):
    """Nothing to send."""


class PublicChoiceOut(AllergensOut):
    id: UUID
    product_name: str = Field(description="The dish, as the business named its product.")
    price_delta: int = Field(description="What it adds to the closed price, in cents; 0: nothing.", json_schema_extra={"money": True})


class PublicCourseOut(Schema):
    id: UUID
    name: str = Field(description="The course («Starters»).")
    options: list[PublicChoiceOut] = Field(description="What can be picked in it today, in its order.")


class PublicComboOut(Schema):
    id: UUID
    name: str
    price: int = Field(description="The closed price, in cents.", json_schema_extra={"money": True})
    image_url: str = Field(description="Where the Hub serves its photo; empty: none.")
    groups: list[PublicCourseOut] = Field(description="Its courses with something to pick, in the order they are asked.")


class PublicPageOut(Schema):
    business_name: str = Field(description="The business's name, as erplora.com registered it; empty in a demo.")
    logo_url: str = Field(description="Where the business's own address serves its logo; empty = none.")
    menus: list[PublicComboOut] = Field(description="The published menus the till offers now, in the menus' order.")
