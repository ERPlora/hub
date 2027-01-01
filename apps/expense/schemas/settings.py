"""Schemas of the expense settings (EXPENSE-F18, EXPENSE-F19): the sending to the accountant and the reminder of what is
due."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints

from apps.expense.schemas import CountOut
from base.schemas.assistant import IN_OWN_WORDS
from base.schemas.people import MailRecipientOut

Every = Literal["month", "quarter"]
EmailStatus = Literal["queued", "sending", "sent", "failed"]
EmailFailure = Literal[
    "refused", "unavailable", "no_reply", "not_built", "unconfirmed", "not_a_member", "password_rejected", "signed_out", ""
]
#: Django's own words, so its translations come with them.
INVALID_EMAIL = _("Enter a valid email address.")
D_FAILURE = (
    "Why it did not go: `refused` (the address takes no mail), `unavailable` (the mail server did not answer), `no_reply` "
    "(no owner's email for the replies), `not_built` (the listing could not be made), `unconfirmed` (it stopped while "
    "sending), `not_a_member` (no longer anyone's of the business), `password_rejected` or `signed_out` (the business's "
    "own address no longer lets it in); empty when it went or waits."
)


def _email(value: str) -> str:
    try:
        validate_email(value)
    except DjangoValidationError:
        raise ValueError(str(INVALID_EMAIL)) from None
    return value


def _email_or_blank(value: str) -> str:
    return value and _email(value)


Email = Annotated[str, StringConstraints(strip_whitespace=True, max_length=254), AfterValidator(_email)]
#: An email, or empty to say none.
EmailOrBlank = Annotated[str, StringConstraints(strip_whitespace=True, max_length=254), AfterValidator(_email_or_blank)]


class SettingsPatchIn(Schema):
    send_enabled: bool | None = Field(
        None, description="Email the accountant each period's listing of expenses.", examples=[True]
    )
    send_to: list[Email] | None = Field(
        None,
        description="The emails the listing goes to. From ERPlora's address, people of the business, the recipients its "
        "settings give; from an address of the business's own (send_from), any, such as the accountancy firm's.",
        examples=[["gestoria@asesorialopez.es"]],
        json_schema_extra=IN_OWN_WORDS,
    )
    send_from: EmailOrBlank | None = Field(
        None,
        description="An address of the business's own the listing leaves from, one of the senders its settings give; "
        "empty: ERPlora sends it on the business's behalf.",
        examples=["bar.lasencina@gmail.com"],
    )
    send_every: Every | None = Field(
        None, description="Every month or every quarter, on the 1st after it ends.", examples=["quarter"]
    )
    remind_enabled: bool | None = Field(
        None, description="Show in the bell the unpaid expenses falling due.", examples=[True]
    )
    remind_days: int | None = Field(None, ge=0, le=32767, description="How many days before the due date.", examples=[5])


class NextSendOut(Schema):
    on: dt.date = Field(description="The day it goes, YYYY-MM-DD.")
    period_from: dt.date = Field(description="The first day of the period it lists, YYYY-MM-DD.")
    period_to: dt.date = Field(description="The last day of the period it lists, YYYY-MM-DD, included.")


class PeriodEmailOut(Schema):
    to_address: str = Field(description="The email it went to.")
    status: EmailStatus = Field(description="`queued` (waits to go), `sending`, `sent` or `failed`.")
    failure: EmailFailure = Field(description=D_FAILURE)


class LastSendOut(Schema):
    period_from: dt.date = Field(description="The first day of the period sent, YYYY-MM-DD.")
    period_to: dt.date = Field(description="The last day of the period sent, YYYY-MM-DD, included.")
    emails: list[PeriodEmailOut] = Field(description="One per address it went to.")


class DueCountOut(CountOut):
    overdue: int = Field(description="Of them, how many are past their due date.")
    earliest: dt.date | None = Field(description="The oldest due date among them.")


class SettingsOut(Schema):
    send_enabled: bool = Field(description="Whether each period's listing of expenses is emailed to the accountant.")
    send_to: list[str] = Field(description="The emails the listing goes to.")
    send_from: str = Field(description="The business's own address the listing leaves from; empty: ERPlora's.")
    send_every: Every = Field(description="`month` or `quarter`: it goes on the 1st after each one ends.")
    remind_enabled: bool = Field(description="Whether the bell shows the unpaid expenses falling due.")
    remind_days: int = Field(description="How many days before the due date the reminder starts.")
    updated_at: dt.datetime | None = Field(description="None while the factory values apply.")
    next_send: NextSendOut | None = Field(description="When the next listing goes, and of which period.")
    last_send: LastSendOut | None = Field(description="The latest period sent, and how each of its emails ended.")
    due: DueCountOut | None = Field(description="With the reminder on, the unpaid expenses it reminds of now.")
    recipients: list[MailRecipientOut] = Field(description="Whom the reader may choose for send_to from ERPlora's address.")
    senders: list[str] = Field(description="The business's own addresses the reader may choose for send_from.")


class PeriodEmailRefIn(Schema):
    id: UUID


class PeriodEmailClaimOut(Schema):
    claimed: bool
    to: str = ""
    period_from: dt.date | None = None
    period_to: dt.date | None = None
    send_from: str = Field("", description="The business's own address it leaves from; empty: ERPlora's.")
    send_from_by: str = Field("", description="Whom it leaves from that address as: who chose where it goes.")


class PeriodEmailRecordIn(PeriodEmailRefIn):
    failure: EmailFailure = ""


class PeriodEmailRecordOut(Schema):
    status: EmailStatus | None


class SendDueOut(Schema):
    queued: int = Field(description="Emails of the period just made.")
    resumed: int = Field(description="Emails nobody took, handed over again.")
    unconfirmed: int = Field(description="Emails stopped while they were sent, kept as not confirmed.")
