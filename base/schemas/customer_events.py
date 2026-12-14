"""What an app's reaction reads of Customers' events (the payloads Customers' WORKBOOK fixes), the rest ignored: the
apps that keep a customer by its card's id join it when a card of theirs appears, move it when two cards are merged and
forget it when its data is erased."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict


class CardIn(Schema):
    """``customer.customer.created``, ``updated``, ``restored`` or ``deleted``: the card the event is about."""

    model_config = ConfigDict(extra="ignore")

    id: UUID = Field(description="The customer's card.")


class MergedIn(Schema):
    """``customer.customer.merged``: the card that stays and the one merged into it."""

    model_config = ConfigDict(extra="ignore")

    id: UUID = Field(description="The customer's card that stays.")
    absorbed_id: UUID = Field(description="The card merged into it.")


class ErasedIn(Schema):
    """``customer.customer.erased``: the card whose personal data was erased."""

    model_config = ConfigDict(extra="ignore")

    id: UUID = Field(description="The customer's card whose personal data was erased.")
