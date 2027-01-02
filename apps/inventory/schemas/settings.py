"""Schemas of the inventory settings."""

from ninja import Field, Schema


class ConfigGetIn(Schema):
    pass


class ConfigPatchIn(Schema):
    allow_sell_without_stock: bool | None = Field(
        None,
        description="True: a sale lowers the stock even if it goes below zero. False: when a sale asks for more than is "
        "left, that item's stock is not lowered (the sale is still charged), and a write-off of more than is left is "
        "refused.",
        examples=[False],
    )
    low_stock_threshold: int | None = Field(
        None,
        ge=0,
        le=1_000_000,
        description="Whole units: the threshold of a product created without its own.",
        examples=[5],
    )
    track_stock: bool | None = Field(
        None, description="Whether the items that do not set it on their own card track their stock.", examples=[True]
    )


class ConfigOut(Schema):
    allow_sell_without_stock: bool = Field(description="Whether a sale lowers the stock below zero.", examples=[False])
    low_stock_threshold: int = Field(description="Default threshold of a new product, in whole units.", examples=[5])
    track_stock: bool = Field(
        description="Whether the items that do not set it on their own card track their stock.", examples=[True]
    )
