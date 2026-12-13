"""Schemas of keeping the grant Microsoft renews for an account. Both grants go sealed, and nothing gives one back."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import SecretStr


class KeepGrantIn(Schema):
    account_id: UUID = Field(description="The account of Microsoft.")
    previous: SecretStr = Field(description="The sealed grant it was reached with, kept until now.")
    grant: SecretStr = Field(description="The sealed grant Microsoft renewed.")


class KeepGrantOut(Schema):
    kept: bool = Field(description="Whether it was kept: not once a later sign-in left another one.")
