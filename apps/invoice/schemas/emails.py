"""Schemas of the emails of an invoice (INVOICE-F26) and of a quote (INVOICE-F34): sending one, their log, the copy of the
PDF each one carried (INVOICE-F43) and what the platform runs on them."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import BeforeValidator

from apps.customer.schemas.fields import Email
from apps.invoice.models import InvoiceEmail
from apps.invoice.schemas.fields import EXAMPLE_EMAIL_ID, InvoiceRefIn, _blank_to_none
from apps.invoice.schemas.quotes import QuoteRefIn
from base.attempt_key import AttemptKey
from base.schemas.people import MailRecipientOut
from base.sensitive import CUSTOMER_CONTACT

EmailStatus = Literal[*InvoiceEmail.Status.values]


class EmailRequestIn(Schema):
    """Where an email goes and the caller's key of the request."""

    to: Annotated[Email | None, BeforeValidator(_blank_to_none)] = Field(
        None,
        title=gettext_noop("Send to"),
        description="The one email address it goes to. From ERPlora's address, one of the recipients its list of emails "
        "gives (the business's own people, who forward it), and without it the email of whoever asks; from an "
        "address of the business's own, any, and without it the one on the customer's card.",
        examples=["nuria@carpinterialema.es"],
    )
    attempt_key: AttemptKey | None = Field(
        None,
        description="A key of the caller's own for THIS email (a new one per email, the same on a retry): asking again "
        "with it never sends twice.",
        examples=["email-fact-2026-000045-1"],
    )
    send_from: Annotated[Email | None, BeforeValidator(_blank_to_none)] = Field(
        None,
        title=gettext_noop("Send from"),
        description="An address of the business's own to send it from, one of the senders its list of emails gives; "
        "without it, ERPlora sends it on the business's behalf.",
        examples=["facturas@labrasa.es"],
    )


class SendEmailIn(EmailRequestIn, InvoiceRefIn):
    """An invoice to email."""


class SendQuoteEmailIn(EmailRequestIn, QuoteRefIn):
    """A quote to email."""


class EmailListIn(InvoiceRefIn):
    """The emails of an invoice."""


class QuoteEmailListIn(QuoteRefIn):
    """The emails of a quote."""


EMAIL_ID = "Id of the email, one of those its list gives; only one it says copied has a copy."


class EmailCopyIn(InvoiceRefIn):
    """The copy of the PDF one email of an invoice carried."""

    email_id: UUID = Field(description=EMAIL_ID, examples=[EXAMPLE_EMAIL_ID])


class QuoteEmailCopyIn(QuoteRefIn):
    """The copy of the PDF one email of a quote carried."""

    email_id: UUID = Field(description=EMAIL_ID, examples=[EXAMPLE_EMAIL_ID])


class InvoiceEmailOut(Schema):
    id: UUID = Field(description="Id of the email: the one invoice.email.copy or invoice.quote_email.copy takes.")
    to: str | None = Field(
        description="The address it goes to; empty once the customer's personal data was erased.",
        json_schema_extra=CUSTOMER_CONTACT,
    )
    status: EmailStatus = Field(description="queued and sending: on its way; sent: the mail server took it; failed.")
    requested_at: dt.datetime = Field(description="When it was asked for: date and time, ISO 8601 with its UTC offset.")
    sent_at: dt.datetime | None = Field(description="When the mail server took it; none until then.")
    reason: str = Field(description="Why it was not sent, in the reader's language; empty otherwise.")
    copied: bool = Field(description="Whether a copy of the PDF it carried is kept, to download as it went out.")
    copy_error: str = Field(
        description="Why the PDF it carried has no copy although it was sent, in the reader's language; empty otherwise."
    )


class EmailListOut(Schema):
    customer_email: str | None = Field(
        description="The email on the customer's card, the one proposed; empty without one.",
        json_schema_extra=CUSTOMER_CONTACT,
    )
    emails: list[InvoiceEmailOut] = Field(description="The newest first.")
    senders: list[str] = Field(
        description="The business's own addresses the reader may send it from (send_from); none: only ERPlora's."
    )
    recipients: list[MailRecipientOut] = Field(
        description="Whom the reader may send it to from ERPlora's address: themselves first and, if they see the "
        "team's contact details, the rest of the business's people."
    )


# ── What only the platform runs ─────────────────────────────────────────────────────────────────


class EmailRefIn(Schema):
    id: UUID = Field(description="Id of the email.")


class EmailClaimOut(Schema):
    claimed: bool = Field(description="False when it was taken already, or there is nothing left to send.")
    invoice_id: UUID | None = None
    quote_id: UUID | None = None
    to: str = ""
    send_from: str = Field("", description="The business's own address it leaves from; empty: ERPlora's.")
    requested_by: str = Field("", description="Who asked for it, as the request was signed.")


class EmailRecordIn(EmailRefIn):
    failure: str = Field("", max_length=60, description="Why it was not sent; empty when the mail server took it.")
    copy_name: str = Field("", max_length=100, description="Where the copy of its PDF is kept; empty without one.")
    copy_error: str = Field("", max_length=60, description="Why its PDF has no copy; empty otherwise.")


class EmailRecordOut(Schema):
    status: EmailStatus | None


class EmailResumeIn(Schema):
    """What stopped half-way."""


class EmailResumeOut(Schema):
    resumed: int = Field(description="How many that nobody took were handed over again.")
    unconfirmed: int = Field(description="How many that stopped while they were sent were told as not confirmed.")


class ForgetCustomerIn(Schema):
    """The payload of ``customer.customer.erased``."""

    id: UUID = Field(description="The customer's card whose personal data was erased.")


class ForgottenOut(Schema):
    forgotten: int = Field(description="How many emails lost their address.")
