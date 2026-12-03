"""Schemas of the accounts a person may send from (the business's mail's «Send from»)."""

from uuid import UUID

from ninja import Field, Schema


class SendersIn(Schema):
    """No input: the caller's own accounts."""


class SenderOut(Schema):
    id: UUID = Field(description="The account's id.")
    address: str = Field(description="The account's address, what the email leaves from.")
    status: str = Field(description="connected, importing, password_rejected or unreachable.")


class SendersOut(Schema):
    rows: list[SenderOut] = Field(description="In the inbox's order: the chat's first, then as they were connected.")
