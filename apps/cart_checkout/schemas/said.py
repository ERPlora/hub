"""What the reads that find a cart or an order by the words a person said answer: only what the assistant's card names
it by, since whoever may change carts or handle orders reads it without «view carts»."""

from uuid import UUID

from ninja import Field, Schema


class FoundCartOut(Schema):
    id: UUID = Field(description="The cart's id.")
    session_token: str = Field(description="Its session code.")
    customer: str = Field(description="Its customer as the cart has them: their full name, else their email; may be empty.")


class FoundOrderOut(Schema):
    id: UUID = Field(description="The order's id.")
    order_number: str = Field(description="Its number, OS-YYYYMMDD-NNNN.")
