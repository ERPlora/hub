"""Schemas of the reactions to Customers' events: what each reads from the event's payload, the rest of it ignored."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict


class MergedIn(Schema):
    """``customer.customer.merged``: the card that stays and the one merged into it."""

    model_config = ConfigDict(extra="ignore")

    id: UUID = Field(description="The customer's card that stays.")
    absorbed_id: UUID = Field(description="The card merged into it.")


class ErasedIn(Schema):
    """``customer.customer.erased``: the card whose personal data was erased."""

    model_config = ConfigDict(extra="ignore")

    id: UUID = Field(description="The customer's card whose personal data was erased.")


class ReactionOut(Schema):
    changed: int = Field(description="How many orders the reaction changed.")
