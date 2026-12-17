"""What the expenses of the Expenses list add up to (EXPENSE-F10)."""

from ninja import Field, Schema

from apps.expense.schemas import total


class ExpenseTotalsOut(Schema):
    spent_amount: int | None = total("What the confirmed expenses add up to, tax included, in cents.")
    spent_count: int = Field(description="How many confirmed expenses are added up.")
    unpaid_amount: int | None = total("What is still to pay of them, in cents.")
    unpaid_count: int = Field(description="How many of them are still to pay.")
    overdue_amount: int | None = total("Of what is still to pay, what is past its due date, in cents.")
    overdue_count: int = Field(description="How many of them are past their due date.")
