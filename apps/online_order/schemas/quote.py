"""What the order a customer is about to send comes to, asked before sending it."""

from ninja import Field, Schema
from pydantic import ConfigDict

from apps.online_order.schemas import MAX_LINES, MONEY, PostalCode, PublicCodeIn, SendLineIn


class PublicQuoteIn(PublicCodeIn):
    model_config = ConfigDict(extra="forbid")

    lines: list[SendLineIn] = Field(min_length=1, max_length=MAX_LINES, description="What the order asks for.")
    postal_code: PostalCode | None = Field(
        None, description="Without a table's code, where a delivery goes: its zone's charge is added."
    )


class PublicQuoteOut(Schema):
    dishes: int = Field(description="What the dishes come to, as the till charges them.", json_schema_extra=MONEY)
    lines: list[int] = Field(
        description="What each line comes to in the total, in the order's order: the till's share of each, which add up "
        "to the total with the delivery charge."
    )
    delivery_fee: int = Field(description="The delivery charge's share of the total; 0 without one.", json_schema_extra=MONEY)
    total: int = Field(description="What the order comes to with its delivery charge, as the till charges it.", json_schema_extra=MONEY)
