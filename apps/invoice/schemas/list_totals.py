"""What the documents of the Invoices list add up to (INVOICE-F16)."""

from ninja import Field, Schema

MONEY = {"money": True}


class InvoiceTotalsOut(Schema):
    invoiced_amount: int = Field(description="What the documents add up to, tax included, in cents.", json_schema_extra=MONEY)
    invoiced_count: int = Field(description="How many documents are added up.")
    pending_amount: int = Field(description="What is still to be collected of them, in cents.", json_schema_extra=MONEY)
    pending_count: int = Field(description="How many of them are still to be collected.")
    overdue_amount: int = Field(
        description="Of what is still to be collected, what is past its due date, in cents.", json_schema_extra=MONEY
    )
    overdue_count: int = Field(description="How many of them are past their due date.")
