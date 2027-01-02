"""Schemas of the vouchers a customer could pay a line of the till with."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import model_validator

from apps.service.schemas.fields import (
    EX_CUSTOMER_ID,
    EX_SERVICE,
    EX_SERVICE_ID,
    SAY_WHICH_SERVICE,
    Page,
    PageIn,
    Said,
    _named,
)

SAY_WHOSE_VOUCHERS = _("Say whose vouchers: the customer's id, name or phone.")

#: Why a voucher is the one the till spends first (only on the first option).
TenderReason = Literal[
    "",
    "only_option",
    "finite_before_unlimited",
    "expires_first",
    "already_started",
    "fewest_sessions_left",
    "oldest_voucher",
    "stable_order",
]


class TenderOptionsIn(PageIn):
    customer_id: UUID | None = Field(
        None, description="The customer whose vouchers pay the line, by id (Customers).", examples=[EX_CUSTOMER_ID]
    )
    customer: Said | None = Field(
        None, description="The customer, by name or phone, when the id is not known.", examples=["+34 612 345 678"]
    )
    service_id: UUID | None = Field(
        None, description="The service of the line to pay, by id.", examples=[EX_SERVICE_ID]
    )
    service: Said | None = Field(None, description="The service, by name.", examples=[EX_SERVICE])

    @model_validator(mode="after")
    def _said(self):
        _named(self.customer_id, self.customer, SAY_WHOSE_VOUCHERS)
        _named(self.service_id, self.service, SAY_WHICH_SERVICE)
        return self


class TenderOptionOut(Schema):
    grant_id: UUID = Field(description="The voucher sold (the purchase) that would pay.")
    package_id: UUID = Field(description="The id of the voucher of the catalog it was sold from.")
    package_name: str = Field(description="The name of the voucher of the catalog it was sold from.")
    granted_at: datetime = Field(description="When it was bought (ISO 8601, with its time zone).")
    max_uses: int | None = Field(description="Sessions it gives, adjustments included; null = unlimited.")
    used: int = Field(description="Sessions spent or held now.")
    remaining_before: int | None = Field(description="Sessions left now; null = unlimited.")
    remaining_after: int | None = Field(description="Sessions left after this one; null = unlimited.")
    is_unlimited: bool = Field(description="Whether it has no limit of sessions.")
    expires_at: datetime | None = Field(description="When it expires (ISO 8601, with its time zone); null = never.")
    is_default: bool = Field(description="The one the till spends first.")
    default_reason: TenderReason = Field(
        description="Why it goes first: only_option, finite_before_unlimited, expires_first, already_started, "
        "fewest_sessions_left, oldest_voucher or stable_order; empty on the others."
    )
    candidate_count: int = Field(description="How many vouchers can pay this line.")


TenderOptionPage = Page[TenderOptionOut]
