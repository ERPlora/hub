"""Schemas of asking first whether a voucher sold may be voided, adjusted or spent."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.service.schemas.fields import EX_GRANT_ID, EX_SERVICE, EX_SERVICE_ID, ByIdIn, Said

VOID_REFUSAL = {"choices_of": "void_refusal"}


class VoidCheckOut(Schema):
    id: UUID = Field(description="The voucher sold's id.")
    voidable: bool = Field(description="Whether it can be voided now.")
    reason: Literal["", "already_voided", "in_use"] = Field(
        description="Why not: already_voided, or in_use (a session was spent or is held); empty when it can.",
        json_schema_extra=VOID_REFUSAL,
    )
    used: int = Field(description="Sessions spent or held now.")


class AdjustCheckOut(Schema):
    id: UUID = Field(description="The voucher sold's id.")
    can_add_uses: bool = Field(
        description="It has a limit of sessions to add to or take from."
    )
    can_extend: bool = Field(description="It has an expiry to extend.")
    uses_left: int | None = Field(description="Sessions left; null = unlimited.")
    expires_at: datetime | None = Field(description="When it expires (ISO 8601, with its time zone); null = never.")
    reason: Literal["", "already_voided"] = Field(
        description="already_voided when it cannot be adjusted any more; empty otherwise.", json_schema_extra=VOID_REFUSAL
    )


class RedeemCheckIn(ByIdIn):
    id: UUID = Field(description="The voucher sold's id, from service.grant.list.", examples=[EX_GRANT_ID])
    service_id: UUID | None = Field(None, description="The service to perform, by id.", examples=[EX_SERVICE_ID])
    service: Said | None = Field(None, description="The service to perform, by name.", examples=[EX_SERVICE])


class RedeemCheckOut(Schema):
    id: UUID = Field(description="The voucher sold's id.")
    redeemable: bool = Field(description="Whether a session can be spent now.")
    reason: Literal["", "voided", "expired", "no_uses_left", "does_not_cover_service"] = Field(
        description="Why not: voided, expired, no_uses_left or does_not_cover_service (the service given is not "
        "covered); empty when it can.",
        json_schema_extra={"choices_of": "redeem_refusal"},
    )
    remaining: int | None = Field(description="Sessions left; null = unlimited.")
