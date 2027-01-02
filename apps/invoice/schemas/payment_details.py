"""Schemas of the payment details (INVOICE-F27): what the business says once, what a manual invoice says of its own and
how both are read."""

from typing import Annotated, Any

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import BeforeValidator

from apps.invoice.payment_details import IBAN_MAX, METHOD_MAX, InvalidIban, compact_iban
from apps.invoice.schemas.fields import _text

IBAN_INVALID = _("That IBAN is not valid.")


def _iban(value: Any) -> Any:
    if not isinstance(value, str):
        return value
    try:
        return compact_iban(value)
    except InvalidIban:
        raise ValueError(str(IBAN_INVALID)) from None


PaymentMethod = _text(METHOD_MAX)
Iban = Annotated[_text(IBAN_MAX), BeforeValidator(_iban)]


class PaymentDetailsIn(Schema):
    """The business's payment details: only what is sent changes."""

    payment_method: PaymentMethod | None = Field(
        None,
        description="How a manual invoice is paid, as its customer reads it («Bank transfer»). Empty removes it; left "
        "out, it stays as it is.",
        examples=["Bank transfer within 30 days"],
    )
    payment_iban: Iban | None = Field(
        None,
        description="IBAN of the account a manual invoice is paid to (its length and check digits are checked). Empty "
        "removes it; left out, it stays as it is.",
        examples=["ES9121000418450200051332"],
    )


class InvoicePaymentIn(Schema):
    """What a manual invoice says of how it is paid; left out, the business's payment details."""

    payment_method: PaymentMethod | None = Field(
        None,
        description="How this invoice is paid, as its customer reads it («Bank transfer»). Left out, the business's "
        "payment details say it; empty, the invoice says none.",
        examples=["Bank transfer within 30 days"],
    )
    payment_iban: Iban | None = Field(
        None,
        description="IBAN of the account this invoice is paid to. Left out, the business's; empty, the invoice says none.",
        examples=["ES9121000418450200051332"],
    )


class PaymentDetailsOut(Schema):
    payment_method: str = Field(description="How it is paid, as the customer reads it; empty when it says none.")
    payment_iban: str = Field(description="IBAN it is paid to, in groups of four; empty when it says none.")
