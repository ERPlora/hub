"""One sending of a chain on its way: the chain, what the gateway is handed and what it answered. Only the platform's own
operations use them (``services/turns.py``)."""

import datetime as dt
from uuid import UUID

from ninja import Field, Schema

from apps.verifactu import gateway
from apps.verifactu.schemas.fields import EnvironmentCode, RouteCode


class ChainIn(Schema):
    issuer_nif: str = Field(description="Tax ID of the chain's issuer.")
    environment: EnvironmentCode = Field(description="testing or production.")


class OutgoingOut(Schema):
    hub: str = Field(description="The business the gateway presents for.")
    issuer_nif: str = Field(description="Tax ID of the chain's issuer.")
    environment: EnvironmentCode = Field(description="testing or production.")
    route: RouteCode = Field(description="Who presents: ERPlora or the business's own certificate.")
    envelope: str = Field(description="The exact XML presented.", repr=False)
    certificate: gateway.Certificate | None = Field(None, description="The own certificate, on its route.", repr=False)
    incident: bool = Field(description="Whether it is declared as late.")
    started_at: dt.datetime = Field(description="When it was prepared.")
    record_ids: list[UUID] = Field(description="Its records, in the chain's order.")
    sending_id: UUID | None = Field(None, description="The turn it has; none when a person waits for it.")


class ClaimOut(Schema):
    outgoing: OutgoingOut | None = Field(description="What to present now; none when nothing leaves.")


class AnsweredIn(Schema):
    outgoing: OutgoingOut = Field(description="What was presented.")
    reply: gateway.Reply = Field(description="What the gateway answered.")
