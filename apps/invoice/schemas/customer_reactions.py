"""What Invoicing's reactions to Customers answer."""

from ninja import Field, Schema


class ReassignedOut(Schema):
    quotes: int = Field(description="How many quotes moved to the card that stays.")
    invoices: int = Field(description="How many invoices moved to the card that stays.")
