"""Schemas of signing in with Microsoft: starting it for an address (or for an account to sign in again), and coming
back from Microsoft's page with what it answered. No output carries the grant."""

from typing import Annotated, Self
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import StringConstraints, model_validator

from apps.email_inbox.schemas.accounts import AccountStatus, Address
from base.schemas.assistant import SYSTEM_DATUM

ONE_OF_THEM = _("Give the address to connect or the account to sign in again.")


class MicrosoftSignInIn(Schema):
    address: Address | None = Field(
        None,
        description="The mailbox to connect; none to sign in again to account_id.",
        examples=["citas@salonaurora.es"],
    )
    account_id: UUID | None = Field(
        None,
        description="The Microsoft account to sign in again; none to connect address.",
        examples=["01a2cf4a-3acc-746e-a3ea-4f49a79af87d"],
    )

    @model_validator(mode="after")
    def _one_of_them(self) -> Self:
        if (self.address is None) == (self.account_id is None):
            raise ValueError(str(ONE_OF_THEM))
        return self


class MicrosoftSignInOut(Schema):
    url: str = Field(description="Microsoft's page, where the person signs in and gives permission.")
    admin_consent_url: str = Field(
        description="Microsoft's page where an administrator approves ERPlora for their organization, to send them "
        "when Microsoft asks for it."
    )


class MicrosoftConnectIn(Schema):
    state: Annotated[str, StringConstraints(min_length=1, max_length=1024)] = Field(
        json_schema_extra=SYSTEM_DATUM,
        description="The state the sign-in left, as Microsoft gave it back.",
        examples=["eyJodWIiOiJsYS1icmFzYSJ9:1tZq8X:Vd3kQm9xN2pR7tLw0aB4cE6fH8jK1mO3"],
    )
    code: Annotated[str, StringConstraints(max_length=4096)] | None = Field(
        None,
        json_schema_extra=SYSTEM_DATUM,
        description="Microsoft's authorization code, when the sign-in went through.",
        examples=["0.AXkAq3x9Tm2bC0yLwZ1nR4sD8fJ6hK2pM5vQ7wE9yU1iO3aS"],
    )
    error: Annotated[str, StringConstraints(max_length=128)] | None = Field(
        None,
        json_schema_extra=SYSTEM_DATUM,
        description="Microsoft's refusal, when the sign-in did not go through.",
        examples=["access_denied"],
    )
    error_description: Annotated[str, StringConstraints(max_length=2048)] | None = Field(
        None,
        json_schema_extra=SYSTEM_DATUM,
        description="Microsoft's words for its refusal.",
        examples=["AADSTS65004: User declined to consent to access the app."],
    )


class MicrosoftConnectOut(Schema):
    id: UUID = Field(description="The account's id.")
    address: str = Field(description="Its email address.")
    status: AccountStatus = Field(description="importing: its last 30 days are being read.")
    reconnected: bool = Field(description="Whether it was an account already connected, signed in again.")
