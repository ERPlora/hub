"""Schemas of the staff members: the directory, a record and its pay, leaving, and adding several at once."""

import datetime as dt
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from live.sensitive import REQUIRES
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints

from apps.staff.schemas.fields import (
    A_NEW_ROLE_SAID,
    A_ROLE,
    A_ROLE_SAID,
    A_ROLE_UNLESS_SAID,
    D_ROLE,
    D_ROLE_ID,
    ROLE,
    MemberRefIn,
    Name,
    Page,
    PageIn,
    Search,
    Text100,
    Text500,
    _both_ways,
    _text,
)
from base.attempt_key import AttemptIn
from base.schemas.assistant import names
from base.schemas.custom_fields import CustomFieldFiltersIn, CustomFieldsOnRow, CustomFieldValueOut, FormFieldValues
from base.schemas.shapes import Colour
from base.sensitive import TEAM_CONTACT

#: The pay on a record, which reaches only whoever holds ``staff.view_compensation`` (``live.sensitive``).
COMPENSATION = {REQUIRES: "staff.view_compensation"}

INVALID_EMAIL = _("Enter a valid email address.")

#: The most rows staff.member.bulk_create takes at once (the old module's batch).
MAX_BULK = 100

MemberStatus = Literal["active", "inactive", "on_leave"]

# Never by email or phone: only whoever sees the team's contact details may know their order.
MEMBER_SORTS = (
    "name",
    "first_name",
    "last_name",
    "role_name",
    "status",
    "is_bookable",
    "hire_date",
    "color",
    "user_id",
    "id",
)

MemberSort = _both_ways(MEMBER_SORTS)


def _email(value: str) -> str:
    if value:
        try:
            validate_email(value)
        except DjangoValidationError:
            raise ValueError(str(INVALID_EMAIL)) from None
    return value


Email = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=254),
    AfterValidator(_email),
]
Phone = _text(20)
EmployeeNumber = _text(50)
Cents = Annotated[int, Field(ge=0, le=99_999_999, json_schema_extra={"money": True})]
Percent = Annotated[Decimal, Field(ge=0, le=100, max_digits=5, decimal_places=2)]

D_SEARCH_MEMBERS = (
    "Text to look for in the name, employee number or role, in the email and phone for whoever sees the team's "
    "contact details, and in the text custom fields for whoever manages the records."
)
D_FIRST_NAME = "First name."
D_LAST_NAME = "Last name(s)."
D_EMAIL = "Email address; empty for none."
D_PHONE = "Phone number, as written; empty for none."
D_TEAM_EMAIL = "Email address; empty for none, and null for whoever does not see the team's contact details."
D_TEAM_PHONE = (
    "Phone number, as written; empty for none, and null for whoever does not see the team's contact details."
)
D_EMPLOYEE_NUMBER = "The business's own employee number; empty for none."
#: The account a record hangs from: the card names it as the write checks it, also before that person's first entry.
A_PERSON = names("staff.account.check", by="user_id")
D_USER_ID = (
    "Id of the business user (account) the record hangs from, the user_id staff.account.list gives; one user, one "
    "live record."
)
D_HIRE_DATE = "Hire date (YYYY-MM-DD)."
D_BOOKABLE = "Whether the person takes appointments."
D_COLOR = "Colour of the person in the agenda, as #RRGGBB; empty for none."
D_SPECIALTIES = "Specialties, as free text."
D_BIO = "Short biography."
D_HOURLY_RATE = (
    "Hourly rate in cents: the minor unit of the business's currency (1250 = 12.50 in euros or złoty, ¥1,250 in yen). "
    "Needs the pay permission."
)
D_COMMISSION = "Commission as a percentage from 0 to 100, with up to two decimals. Needs the pay permission."
D_HR_NOTES = "Private HR notes; only shown with the pay. Needs the pay permission."


class MemberStatsIn(Schema):
    pass


class MineIn(Schema):
    pass


class CurrentMemberIn(Schema):
    pass


class MemberListIn(PageIn, CustomFieldFiltersIn):
    search: Search | None = Field(None, description=D_SEARCH_MEMBERS)
    first_name: Search | None = Field(
        None, description="Keep the records whose first name contains this."
    )
    last_name: Search | None = Field(
        None, description="Keep the records whose last name contains this."
    )
    email: Search | None = Field(
        None, description="Keep the records whose email contains this.", json_schema_extra=TEAM_CONTACT
    )
    phone: Search | None = Field(
        None, description="Keep the records whose phone contains this.", json_schema_extra=TEAM_CONTACT
    )
    status: MemberStatus | None = Field(
        None, description="Keep the records in this status."
    )
    role_id: UUID | None = Field(
        None, description="Keep the records with this role (by id)."
    )
    role_name: Search | None = Field(
        None, description="Keep the records with this role (by its exact name)."
    )
    is_bookable: bool | None = Field(
        None, description="Keep only the bookable (true) or the not bookable (false)."
    )
    hire_date_from: dt.date | None = Field(
        None, description="Keep the records hired on or after this date."
    )
    hire_date_to: dt.date | None = Field(
        None, description="Keep the records hired on or before this date."
    )
    color: Colour | None = Field(
        None, description="Keep the records with this colour (#RRGGBB)."
    )
    user_id: UUID | None = Field(
        None, description="Keep the record linked to this business user."
    )
    sort: MemberSort = Field(
        "name", description="Column to sort by; a leading '-' sorts descending."
    )


class MemberIn(Schema):
    first_name: Name = Field(description=D_FIRST_NAME)
    last_name: Name = Field(description=D_LAST_NAME)
    email: Email = Field("", description=D_EMAIL)
    phone: Phone = Field("", description=D_PHONE)
    employee_number: EmployeeNumber = Field("", description=D_EMPLOYEE_NUMBER)
    role_id: UUID | None = Field(None, title=ROLE, description=D_ROLE_ID, json_schema_extra=A_ROLE)
    role: Text100 | None = Field(None, description=D_ROLE, json_schema_extra=A_ROLE_SAID)
    user_id: UUID | None = Field(None, description=D_USER_ID, json_schema_extra=A_PERSON)
    hire_date: dt.date | None = Field(None, description=D_HIRE_DATE)
    status: MemberStatus = Field(
        "active", description="Status the record is born with; active by default."
    )
    is_bookable: bool = Field(True, description=D_BOOKABLE)
    color: Colour = Field("", description=D_COLOR)
    specialties: str = Field("", description=D_SPECIALTIES)
    bio: str = Field("", description=D_BIO)
    hourly_rate: Cents = Field(0, description=D_HOURLY_RATE)
    commission_rate: Percent = Field(Decimal("0"), description=D_COMMISSION)
    notes: str = Field("", description=D_HR_NOTES)


class MemberCreateIn(AttemptIn, MemberIn):
    field_values: FormFieldValues = None


class MemberPatchIn(MemberRefIn):
    """Only the fields sent are changed. ``null`` clears ``role_id``, ``user_id`` and ``hire_date``
    and leaves any other field as it is."""

    first_name: Name | None = Field(None, description=D_FIRST_NAME)
    last_name: Name | None = Field(None, description=D_LAST_NAME)
    email: Email | None = Field(None, description=D_EMAIL)
    phone: Phone | None = Field(None, description=D_PHONE)
    employee_number: EmployeeNumber | None = Field(None, description=D_EMPLOYEE_NUMBER)
    role_id: UUID | None = Field(
        None,
        title=ROLE,
        description=D_ROLE_ID + " Send null to remove the role.",
        json_schema_extra=A_ROLE_UNLESS_SAID,
    )
    role: Text100 | None = Field(None, description=D_ROLE, json_schema_extra=A_NEW_ROLE_SAID)
    user_id: UUID | None = Field(
        None, description=D_USER_ID + " Send null to unlink it.", json_schema_extra=A_PERSON
    )
    hire_date: dt.date | None = Field(
        None, description=D_HIRE_DATE + " Send null to clear it."
    )
    status: MemberStatus | None = Field(
        None,
        description="New status: active, on_leave or inactive (inactive refuses live time off).",
    )
    is_bookable: bool | None = Field(None, description=D_BOOKABLE)
    color: Colour | None = Field(None, description=D_COLOR)
    specialties: str | None = Field(None, description=D_SPECIALTIES)
    bio: str | None = Field(None, description=D_BIO)
    hourly_rate: Cents | None = Field(None, description=D_HOURLY_RATE)
    commission_rate: Percent | None = Field(None, description=D_COMMISSION)
    notes: str | None = Field(None, description=D_HR_NOTES)
    field_values: FormFieldValues = None


class TerminateIn(MemberRefIn):
    """``termination_date`` empty = today, in the business's time zone."""

    termination_date: dt.date | None = Field(
        None, description="Last working day (YYYY-MM-DD); empty means today."
    )
    reason: Text500 = Field(
        "", description="Why the person leaves (optional, up to 500 characters)."
    )


class BulkMemberIn(Schema):
    """One row of a batch. Its own problems (a blank name, a bad email or date, a negative rate, a role
    that is not this business's) skip the row with a reason; the rest of the batch goes in."""

    first_name: Text100 = Field(description=D_FIRST_NAME)
    last_name: Text100 = Field(description=D_LAST_NAME)
    email: _text(254) = Field("", description=D_EMAIL)
    phone: Phone = Field("", description=D_PHONE)
    role_id: UUID | None = Field(None, title=ROLE, description=D_ROLE_ID, json_schema_extra=A_ROLE)
    role: Text100 | None = Field(None, description=D_ROLE, json_schema_extra=A_ROLE_SAID)
    # Any text up to 100: a date that does not parse skips its row (invalid_hire_date), not the batch.
    hire_date: _text(100) | None = Field(None, description=D_HIRE_DATE)
    hourly_rate: int = Field(0, le=99_999_999, description=D_HOURLY_RATE, json_schema_extra={"money": True})
    is_bookable: bool = Field(True, description=D_BOOKABLE)
    bio: str = Field("", description=D_BIO)
    specialties: str = Field("", description=D_SPECIALTIES)


class BulkCreateIn(Schema):
    members: list[BulkMemberIn] = Field(
        min_length=1,
        max_length=MAX_BULK,
        title=gettext_noop("Staff members"),
        description="The people to add, 1 to 100 rows; each one is born active.",
    )


class BulkSkippedOut(Schema):
    index: int = Field(description="Position of the row in the batch, from 0.")
    reason: str = Field(
        description="name_required, invalid_email, invalid_hire_date, negative_hourly_rate or role_not_found."
    )


class BulkCreatedOut(Schema):
    created: list[UUID]
    skipped: list[BulkSkippedOut]


class CompensationListIn(MemberListIn):
    """The directory's filters, sort and pages (a screen reads the pay of the very rows it shows), and
    one member by id."""

    id: UUID | None = Field(None, description="Only this staff member.")


class MemberOut(Schema):
    id: UUID
    first_name: str
    last_name: str
    full_name: str
    email: str | None = Field(description=D_TEAM_EMAIL, json_schema_extra=TEAM_CONTACT)
    phone: str | None = Field(description=D_TEAM_PHONE, json_schema_extra=TEAM_CONTACT)
    employee_number: str
    role_id: UUID | None
    role_name: str | None
    user_id: UUID | None = Field(
        description="The business user the record hangs from, if any."
    )
    status: MemberStatus
    is_bookable: bool
    hire_date: dt.date | None
    color: str


class MemberRowOut(CustomFieldsOnRow, MemberOut):
    """A row of the directory, with the pay its «Rate/h» column shows to whoever may see it."""

    hourly_rate: int | None = Field(
        description="Hourly rate in cents; only to whoever sees the pay.",
        json_schema_extra={**COMPENSATION, "money": True},
    )


class MemberRecordOut(MemberOut):
    specialties: str
    bio: str
    created_at: dt.datetime
    updated_at: dt.datetime


class MemberDetailOut(MemberRecordOut):
    """A record as whoever works with the team reads it; one's own (``MemberMineOut``) has no custom fields."""

    custom_fields: list[CustomFieldValueOut] = Field(
        description="The active custom fields with its values; none for whoever does not manage the records."
    )


class MemberMineOut(MemberRecordOut):
    # One's own record: their own contact details, whoever they are.
    email: str = Field(description=D_EMAIL)
    phone: str = Field(description=D_PHONE)
    hourly_rate: int = Field(description="Hourly rate in cents.", json_schema_extra={"money": True})
    commission_rate: Decimal = Field(description="Commission, in percent.")


class MineOut(Schema):
    member: MemberMineOut | None = Field(
        description="The caller's own record; null without one."
    )


class CurrentMemberRecordOut(Schema):
    id: UUID
    full_name: str


class CurrentMemberOut(Schema):
    member: CurrentMemberRecordOut | None = Field(
        description="The caller's own record, its id and name only; null without one."
    )


class CompensationOut(Schema):
    id: UUID
    user_id: UUID | None
    full_name: str
    role_id: UUID | None
    role_name: str | None
    status: MemberStatus
    hourly_rate: int = Field(description="Hourly rate in cents.", json_schema_extra={"money": True})
    commission_rate: Decimal = Field(description="Commission, in percent.")
    notes: str = Field(description="Private HR notes.")


MemberPage = Page[MemberRowOut]
CompensationPage = Page[CompensationOut]


class MemberStatsOut(Schema):
    total: int = Field(description="Records that are not terminated.")
    active: int
    on_leave: int
    inactive: int
    absent_today: int = Field(
        description="People with approved time off covering today."
    )
    pending_time_off: int = Field(
        description="Time-off requests waiting for an answer."
    )


class TerminatedOut(Schema):
    id: UUID
    termination_date: dt.date
