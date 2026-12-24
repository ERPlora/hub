"""Where some expenses are in their reading, whatever the list shows: what the Expenses list follows of the files it
just uploaded."""

from uuid import UUID

from ninja import Field, Schema

from apps.expense.schemas import Status


class ExpenseStatusesIn(Schema):
    ids: list[UUID] = Field(min_length=1, max_length=100, description="The expenses to follow.")


class ExpenseStatusOut(Schema):
    id: UUID
    status: Status | None = Field(description="Where the expense is; none once it no longer exists (discarded).")


class ExpenseStatusesOut(Schema):
    rows: list[ExpenseStatusOut]
