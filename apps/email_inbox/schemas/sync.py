"""Schemas of the reading of the accounts: the worker's task, the outcome of a reading and opening the inbox."""

from typing import Literal
from uuid import UUID

from ninja import Field, Schema


class SyncIn(Schema):
    pass


class SyncOut(Schema):
    accounts: int = Field(description="How many accounts are being read.")


class RecordSyncIn(Schema):
    account_id: UUID = Field(description="The account read.")
    outcome: Literal["read", "password_rejected", "unreachable", "application_refused"] = Field(
        description="How the reading went: read, the server refused the password, it did not answer, or the "
        "platform's own application at the provider was refused (the account stays as it was)."
    )
    message: str = Field("", max_length=500, description="What the server said, as it said it.")


class RecordSyncOut(Schema):
    status: str | None = Field(description="The account's state now; none once disconnected.")


class RefreshIn(Schema):
    pass


class RefreshOut(Schema):
    accounts: int = Field(description="How many of one's accounts are read now instead of at their time.")
