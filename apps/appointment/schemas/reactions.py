"""The reactions to other apps' events: their payloads."""

from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict


class Payload(Schema):
    """Another app's event payload: what this app reads of it (the rest is ignored)."""

    model_config = ConfigDict(extra="ignore")


class MergedIn(Payload):
    id: UUID = Field(description="The customer's card that stays.")
    absorbed_id: UUID = Field(title=gettext_noop("Duplicate customer"), description="The card merged into it.")


class CustomerEventIn(Payload):
    id: UUID = Field(description="The customer's card.")


class MemberEventIn(Payload):
    id: UUID = Field(description="The professional.")


class AtTheTill(Payload):
    actor: str = Field("", description="Who did it at the till, as the outbox keeps them; empty: the platform.")


class SaleFromAppointmentIn(AtTheTill):
    """A sale of an appointment, or the close of a check, which names no sale and the appointments on it, if any."""

    sale_id: UUID | None = None
    appointment_id: UUID | None = None
    appointment_ids: list[UUID] = Field([], title=gettext_noop("Appointments"))


class SaleVoidedIn(AtTheTill):
    sale_id: UUID
    appointment_id: UUID | None = Field(None, description="The first of them.")
    appointment_ids: list[UUID] = Field(
        [], title=gettext_noop("Appointments"), description="The appointments that sale charged, whole or in part."
    )


class OrderVoidedIn(Payload):
    order_id: UUID


class OrderMergedIn(Payload):
    from_order_id: UUID = Field(
        title=gettext_noop("Joined check"), description="The check that was joined into another one."
    )


class ReactionOut(Schema):
    changed: int = Field(description="How many rows the reaction changed.")
