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
#: Why an email to the accountant did not go: the address takes no mail, the mail server did not answer, the business has
#: no owner's email for the replies, the listing could not be made, it stopped while it was being sent, or the address is
#: no longer anyone's of the business.
EmailFailure = Literal["refused", "unavailable", "no_reply", "not_built", "unconfirmed", "not_a_member", ""]
#: Django's own words, so its translations come with them.
INVALID_EMAIL = _("Enter a valid email address.")


def _email(value: str) -> str:
    try:
        validate_email(value)
    except DjangoValidationError:
        raise ValueError(str(INVALID_EMAIL)) from None
    return value


Email = Annotated[str, StringConstraints(strip_whitespace=True, max_length=254), AfterValidator(_email)]


class SettingsPatchIn(Schema):
    send_enabled: bool | None = Field(None, description="Email the accountant each period's listing of expenses.")
    send_to: list[Email] | None = Field(
        None,
        description="The emails the listing goes to: people of the business, the recipients its settings give.",
        json_schema_extra=IN_OWN_WORDS,
    )
    send_every: Every | None = Field(None, description="Every month or every quarter, on the 1st after it ends.")
    remind_enabled: bool | None = Field(None, description="Show in the bell the unpaid expenses falling due.")
    remind_days: int | None = Field(None, ge=0, le=32767, description="How many days before the due date.")


class NextSendOut(Schema):
    on: dt.date
    period_from: dt.date
    period_to: dt.date


class PeriodEmailOut(Schema):
    to_address: str
    status: EmailStatus
    failure: EmailFailure


class LastSendOut(Schema):
    period_from: dt.date
    period_to: dt.date
    emails: list[PeriodEmailOut]


class DueCountOut(CountOut):
    overdue: int = Field(description="Of them, how many are past their due date.")
    earliest: dt.date | None = Field(description="The oldest due date among them.")


class SettingsOut(Schema):
    send_enabled: bool
    send_to: list[str]
    send_every: Every
    remind_enabled: bool
    remind_days: int
    updated_at: dt.datetime | None = Field(description="None while the factory values apply.")
    next_send: NextSendOut | None = Field(description="When the next listing goes, and of which period.")
    last_send: LastSendOut | None = Field(description="The latest period sent, and how each of its emails ended.")
    due: DueCountOut | None = Field(description="With the reminder on, the unpaid expenses it reminds of now.")
    recipients: list[MailRecipientOut] = Field(description="Whom the reader may choose for send_to.")


class PeriodEmailRefIn(Schema):
    id: UUID


class PeriodEmailClaimOut(Schema):
    claimed: bool
    to: str = ""
    period_from: dt.date | None = None
    period_to: dt.date | None = None


class PeriodEmailRecordIn(PeriodEmailRefIn):
    failure: EmailFailure = ""


class PeriodEmailRecordOut(Schema):
    status: EmailStatus | None


class SendDueOut(Schema):
    queued: int = Field(description="Emails of the period just made.")
    resumed: int = Field(description="Emails nobody took, handed over again.")
    unconfirmed: int = Field(description="Emails stopped while they were sent, kept as not confirmed.")
