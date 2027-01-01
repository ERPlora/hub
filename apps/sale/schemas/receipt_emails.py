"""Schemas of the emails of a sale's receipt (SALE-F45): sending one, the window's read of them and what the platform
runs on them."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import BeforeValidator

from apps.customer.schemas.fields import Email
from apps.invoice.schemas.fields import _blank_to_none
from apps.sale.models.receipt_emails import ReceiptEmail
from apps.sale.schemas.sales import SalePrintIn, SaleRefIn
from base.attempt_key import AttemptKey
from base.schemas.people import MailRecipientOut
from base.sensitive import CUSTOMER_CONTACT

EmailStatus = Literal[*ReceiptEmail.Status.values]


class SendReceiptEmailIn(SalePrintIn):
    """A sale's receipt to email, as the original or a copy."""

    duplicate: bool = Field(
        True,
        title=gettext_noop("Marked as a copy"),
        description="Marked «DUPLICATE»: every one sent from Sales is a copy; only the one right after charging is the "
        "original.",
    )
    to: Email = Field(
        title=gettext_noop("Send to"),
        min_length=1,
        description="The one email address it goes to. From ERPlora's address, one of the recipients its list of emails "
        "gives (the business's own people, who forward it); from an address of the business's own, any, such as the "
        "customer's.",
        examples=["ana@barlaesquina.es"],
    )
    send_from: Annotated[Email | None, BeforeValidator(_blank_to_none)] = Field(
        None,
        title=gettext_noop("Send from"),
        description="An address of the business's own to send it from, one of the senders its list of emails gives; "
        "without it, ERPlora sends it on the business's behalf.",
        examples=["tickets@barlaesquina.es"],
    )
    attempt_key: AttemptKey | None = Field(
        None,
        description="A key of the caller's own for THIS email (a new one per email, the same on a retry): asking again "
        "with it never sends twice.",
        examples=["till-2:email-0042"],
    )


class ReceiptEmailCheckOut(Schema):
    """What leaves with a receipt's email, for its card."""

    id: UUID = Field(description="The sale's id.")
    document: str = Field(title=gettext_noop("Document"), description="The receipt or the invoice, by its number.")
    customer: str = Field(title=gettext_noop("Customer"), description="Its customer's name; empty without one.")
    total: int = Field(title=gettext_noop("Total"), description="Its total in cents.", json_schema_extra={"money": True})
    currency: str = Field(description="The currency it was charged in.")
    currency_decimals: int = Field(description="The decimals of that currency.")


class ReceiptEmailListIn(SaleRefIn):
    """The emails of a sale's receipt."""


class ReceiptEmailOut(Schema):
    id: UUID = Field(description="Id of the email.")
    to: str | None = Field(
        description="The address it goes to; empty once the customer's personal data was erased.",
        json_schema_extra=CUSTOMER_CONTACT,
    )
    status: EmailStatus = Field(description="queued and sending: on its way; sent: the mail server took it; failed.")
    requested_at: dt.datetime = Field(description="When it was asked for.")
    sent_at: dt.datetime | None = Field(description="When the mail server took it; none until then.")
    reason: str = Field(description="Why it was not sent, in the reader's language; empty otherwise.")


class ReceiptEmailListOut(Schema):
    customer_email: str | None = Field(
        description="The email on the card of the sale's customer, the one proposed; empty without one.",
        json_schema_extra=CUSTOMER_CONTACT,
    )
    emails: list[ReceiptEmailOut] = Field(description="The newest first.")
    senders: list[str] = Field(
        description="The business's own addresses the reader may send it from (send_from); none: only ERPlora's."
    )
    recipients: list[MailRecipientOut] = Field(
        description="Whom the reader may send it to from ERPlora's address: themselves first and, if they see the "
        "team's contact details, the rest of the business's people."
    )


# What only the platform runs


class ReceiptEmailRefIn(Schema):
    id: UUID = Field(description="Id of the email.")


class ReceiptEmailClaimOut(Schema):
    claimed: bool = Field(description="False when it was taken already, or there is nothing left to send.")
    sale_id: UUID | None = Field(None, description="The sale whose receipt it carries.")
    to: str = Field("", description="The address it goes to.")
    duplicate: bool = Field(True, description="Whether its PDF is marked «DUPLICATE».")
    send_from: str = Field("", description="The business's own address it leaves from; empty: ERPlora's.")
    requested_by: str = Field("", description="Who asked for it, as whom it leaves from the business's own address.")


class ReceiptEmailRecordIn(ReceiptEmailRefIn):
    failure: str = Field("", max_length=60, description="Why it was not sent; empty when the mail server took it.")


class ReceiptEmailRecordOut(Schema):
    status: EmailStatus | None = Field(description="How it ended; none when it was not on its way.")


class ReceiptEmailResumeIn(Schema):
    """What stopped half-way."""


class ReceiptEmailResumeOut(Schema):
    resumed: int = Field(description="How many that nobody took were handed over again.")
    unconfirmed: int = Field(description="How many that stopped while they were sent were told as not confirmed.")


class ForgetCustomerIn(Schema):
    """The payload of ``customer.customer.erased``."""

    id: UUID = Field(description="The customer's card whose personal data was erased.")


class ForgottenOut(Schema):
    forgotten: int = Field(description="How many emails lost their address.")
