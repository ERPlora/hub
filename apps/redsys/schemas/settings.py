"""The settings: what is read, what a save changes, and the secret key, which only goes in."""

from typing import Annotated, Literal

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, SecretStr, StringConstraints, field_validator

from apps.redsys.models import MERCHANT_CODE_LENGTH, TERMINAL_LENGTH, Environment

#: Room for any key of Redsys's, which are of 32 characters.
KEY_MAX_LENGTH = 256
WRITE_THE_KEY = _("Enter the secret key.")

EnvironmentCode = Literal[*Environment.values]
MerchantCode = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MERCHANT_CODE_LENGTH)]
Terminal = Annotated[str, StringConstraints(strip_whitespace=True, max_length=TERMINAL_LENGTH)]


class In(Schema):
    # What was sent is never repeated by an error: it may be the key, sent where it does not go.
    model_config = ConfigDict(extra="forbid", hide_input_in_errors=True)


class NoIn(In):
    pass


class SettingsIn(In):
    merchant_code: MerchantCode | None = Field(
        None,
        description="The merchant code (FUC) the business's bank gave it, up to 9 characters.",
        examples=["999008881"],
    )
    terminal: Terminal | None = Field(
        None,
        title=gettext_noop("Terminal"),
        description="The terminal number the bank gave with the merchant code, up to 3 characters.",
        examples=["001"],
    )
    environment: EnvironmentCode | None = Field(
        None,
        description="`test`: Redsys's test environment; `live`: the real one, only on the production Hub.",
        examples=["test"],
    )
    table_payments: bool | None = Field(
        None,
        description="Customers see their check on their table's page and pay it by card; it needs the merchant code, "
        "the terminal and the key saved.",
        examples=[True],
    )


class KeyIn(In):
    key: SecretStr = Field(
        max_length=KEY_MAX_LENGTH,
        title=gettext_noop("Secret key"),
        description="The signing key shown in Redsys's portal, typed by the person on the screen; it is never shown again.",
        # Redsys's published key of its test merchant 999008881: it signs nothing real.
        examples=["sq7HjrUOBfKmC576ILgskD5srU870gJ7"],
    )

    @field_validator("key")
    @classmethod
    def _written(cls, value: SecretStr) -> SecretStr:
        key = value.get_secret_value().strip()
        if not key:
            raise ValueError(str(WRITE_THE_KEY))
        return SecretStr(key)


class SettingsOut(Schema):
    merchant_code: str = Field(description="The merchant code (FUC); empty until it is saved.", examples=["999008881"])
    terminal: str = Field(description="The terminal number; empty until it is saved.", examples=["001"])
    key_saved: bool = Field(
        description="Whether a secret key this Hub can sign with is saved. The key itself is never given.",
        examples=[True],
    )
    environment: EnvironmentCode = Field(
        description="`test` or `live`, the one the next payments use.", examples=["test"]
    )
    live_allowed: bool = Field(
        description="Whether the live environment can be chosen on this Hub: on production only.", examples=[True]
    )
    test_payments_charge: bool = Field(
        description="Whether a payment with the test environment charges the check on this Hub: never on production.",
        examples=[False],
    )
    table_payments: bool = Field(
        description="Customers pay their check by card from their table's page.", examples=[True]
    )
    ready: bool = Field(
        description="Whether the merchant code, the terminal and the key are all there to charge with.",
        examples=[True],
    )
    key_storage_available: bool = Field(description="Whether this server can keep secret keys.", examples=[True])
