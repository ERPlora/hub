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
    D_FULL_NAME,
    D_MOMENT,
    D_RECORD_ID,
    D_RECORD_ROLE_ID,
    D_ROLE,
    D_ROLE_ID,
    D_ROLE_NAME,
    EXAMPLE_MEMBER,
    EXAMPLE_MEMBER_ID,
    EXAMPLE_MOMENT,
    EXAMPLE_ROLE_ID,
    EXAMPLE_USER_ID,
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
D_STATUS = (
    "active: works in the business; on_leave: away on leave for a while; inactive: deactivated, no longer bookable, "
    "with nothing deleted."
)


class MemberStatsIn(Schema):
    pass


class MineIn(Schema):
    pass


class CurrentMemberIn(Schema):
    pass


class MemberListIn(PageIn, CustomFieldFiltersIn):
    search: Search | None = Field(None, description=D_SEARCH_MEMBERS, examples=["Lucía"])
    first_name: Search | None = Field(
        None, description="Keep the records whose first name contains this.", examples=["Lucía"]
    )
    last_name: Search | None = Field(
        None, description="Keep the records whose last name contains this.", examples=["Martín"]
    )
    email: Search | None = Field(
        None, description="Keep the records whose email contains this.", json_schema_extra=TEAM_CONTACT,
        examples=["salonaurora.es"],
    )
    phone: Search | None = Field(
        None, description="Keep the records whose phone contains this.", json_schema_extra=TEAM_CONTACT,
        examples=["612"],
    )
    status: MemberStatus | None = Field(
        None, description="Keep the records in this status. " + D_STATUS, examples=["active"]
    )
    role_id: UUID | None = Field(
        None, description="Keep the records with this role (by id).", examples=[EXAMPLE_ROLE_ID]
    )
    role_name: Search | None = Field(
        None, description="Keep the records with this role (by its exact name).", examples=["Stylist"]
    )
    is_bookable: bool | None = Field(
        None, description="Keep only the bookable (true) or the not bookable (false).", examples=[True]
    )
    hire_date_from: dt.date | None = Field(
        None, description="Keep the records hired on or after this date (YYYY-MM-DD).", examples=["2025-01-01"]
    )
    hire_date_to: dt.date | None = Field(
        None, description="Keep the records hired on or before this date (YYYY-MM-DD).", examples=["2025-12-31"]
    )
    color: Colour | None = Field(
        None, description="Keep the records with this colour (#RRGGBB).", examples=["#E91E63"]
    )
    user_id: UUID | None = Field(
        None, description="Keep the record linked to this business user.", examples=[EXAMPLE_USER_ID]
    )
    sort: MemberSort = Field(
        "name", description="Column to sort by; a leading '-' sorts descending.", examples=["-hire_date"]
    )


class MemberIn(Schema):
    first_name: Name = Field(description=D_FIRST_NAME, examples=["Lucía"])
    last_name: Name = Field(description=D_LAST_NAME, examples=["Martín López"])
    email: Email = Field("", description=D_EMAIL, examples=["lucia.martin@salonaurora.es"])
    phone: Phone = Field("", description=D_PHONE, examples=["+34 612 345 678"])
    employee_number: EmployeeNumber = Field("", description=D_EMPLOYEE_NUMBER, examples=["E-014"])
    role_id: UUID | None = Field(
        None, title=ROLE, description=D_ROLE_ID, json_schema_extra=A_ROLE, examples=[EXAMPLE_ROLE_ID]
    )
    role: Text100 | None = Field(None, description=D_ROLE, json_schema_extra=A_ROLE_SAID, examples=["Stylist"])
    user_id: UUID | None = Field(None, description=D_USER_ID, json_schema_extra=A_PERSON, examples=[EXAMPLE_USER_ID])
    hire_date: dt.date | None = Field(None, description=D_HIRE_DATE, examples=["2024-09-02"])
    status: MemberStatus = Field(
        "active", description="Status the record is born with; active by default. " + D_STATUS, examples=["active"]
    )
    is_bookable: bool = Field(True, description=D_BOOKABLE, examples=[True])
    color: Colour = Field("", description=D_COLOR, examples=["#E91E63"])
    specialties: str = Field("", description=D_SPECIALTIES, examples=["Balayage and colour correction"])
    bio: str = Field("", description=D_BIO, examples=["Ten years colouring hair, trained in Madrid."])
    hourly_rate: Cents = Field(0, description=D_HOURLY_RATE, examples=[1250])
    commission_rate: Percent = Field(Decimal("0"), description=D_COMMISSION, examples=[10])
    notes: str = Field("", description=D_HR_NOTES, examples=["Prefers morning shifts."])


class MemberCreateIn(AttemptIn, MemberIn):
    field_values: FormFieldValues = None


class MemberPatchIn(MemberRefIn):
    """Only the fields sent are changed. ``null`` clears ``role_id``, ``user_id`` and ``hire_date``
    and leaves any other field as it is."""

    first_name: Name | None = Field(None, description=D_FIRST_NAME)
    last_name: Name | None = Field(None, description=D_LAST_NAME)
    email: Email | None = Field(None, description=D_EMAIL)
    phone: Phone | None = Field(None, description=D_PHONE, examples=["+34 699 111 222"])
    employee_number: EmployeeNumber | None = Field(None, description=D_EMPLOYEE_NUMBER)
    role_id: UUID | None = Field(
        None,
        title=ROLE,
        description=D_ROLE_ID + " Send null to remove the role.",
        json_schema_extra=A_ROLE_UNLESS_SAID,
        examples=[EXAMPLE_ROLE_ID],
    )
    role: Text100 | None = Field(None, description=D_ROLE, json_schema_extra=A_NEW_ROLE_SAID, examples=["Senior stylist"])
    user_id: UUID | None = Field(
        None, description=D_USER_ID + " Send null to unlink it.", json_schema_extra=A_PERSON, examples=[EXAMPLE_USER_ID]
    )
    hire_date: dt.date | None = Field(
        None, description=D_HIRE_DATE + " Send null to clear it.", examples=["2024-09-02"]
    )
    status: MemberStatus | None = Field(
        None,
        description="New status; inactive is refused while the person has pending or approved time off that has not "
        "ended. " + D_STATUS,
        examples=["on_leave"],
    )
    is_bookable: bool | None = Field(None, description=D_BOOKABLE, examples=[False])
    color: Colour | None = Field(None, description=D_COLOR)
    specialties: str | None = Field(None, description=D_SPECIALTIES)
    bio: str | None = Field(None, description=D_BIO)
    hourly_rate: Cents | None = Field(None, description=D_HOURLY_RATE, examples=[1400])
    commission_rate: Percent | None = Field(None, description=D_COMMISSION, examples=[12.5])
    notes: str | None = Field(None, description=D_HR_NOTES)
    field_values: FormFieldValues = None


class TerminateIn(MemberRefIn):
    """``termination_date`` empty = today, in the business's time zone."""

    termination_date: dt.date | None = Field(
        None, description="Last working day (YYYY-MM-DD); empty means today.", examples=["2026-03-31"]
    )
    reason: Text500 = Field(
        "", description="Why the person leaves (optional, up to 500 characters).", examples=["Moving to another city."]
    )


class BulkMemberIn(Schema):
    """One row of a batch. Its own problems (a blank name, a bad email or date, a negative rate, a role
    that is not this business's) skip the row with a reason; the rest of the batch goes in."""

    first_name: Text100 = Field(description=D_FIRST_NAME, examples=["Pablo"])
    last_name: Text100 = Field(description=D_LAST_NAME, examples=["Gómez"])
    email: _text(254) = Field("", description=D_EMAIL, examples=["pablo.gomez@salonaurora.es"])
    phone: Phone = Field("", description=D_PHONE, examples=["+34 655 987 321"])
    role_id: UUID | None = Field(
        None, title=ROLE, description=D_ROLE_ID, json_schema_extra=A_ROLE, examples=[EXAMPLE_ROLE_ID]
    )
    role: Text100 | None = Field(None, description=D_ROLE, json_schema_extra=A_ROLE_SAID, examples=["Receptionist"])
    # Any text up to 100: a date that does not parse skips its row (invalid_hire_date), not the batch.
    hire_date: _text(100) | None = Field(None, description=D_HIRE_DATE, examples=["2026-03-02"])
    hourly_rate: int = Field(
        0, le=99_999_999, description=D_HOURLY_RATE, json_schema_extra={"money": True}, examples=[1100]
    )
    is_bookable: bool = Field(True, description=D_BOOKABLE, examples=[False])
    bio: str = Field("", description=D_BIO, examples=["Front desk and bookings."])
    specialties: str = Field("", description=D_SPECIALTIES, examples=["Reception"])


class BulkCreateIn(Schema):
    members: list[BulkMemberIn] = Field(
        min_length=1,
        max_length=MAX_BULK,
        title=gettext_noop("Staff members"),
        description="The people to add, 1 to 100 rows; each one is born active.",
        examples=[
            [
                {"first_name": "Lucía", "last_name": "Martín", "role": "Stylist", "hourly_rate": 1250},
                {"first_name": "Pablo", "last_name": "Gómez", "role": "Receptionist", "is_bookable": False},
            ]
        ],
    )


class BulkSkippedOut(Schema):
    index: int = Field(description="Position of the row in the batch, from 0.", examples=[1])
    reason: str = Field(
        description="name_required, invalid_email, invalid_hire_date, negative_hourly_rate or role_not_found.",
        examples=["role_not_found"],
    )


class BulkCreatedOut(Schema):
    created: list[UUID] = Field(
        description="The ids of the records created, in the order of their rows.", examples=[[EXAMPLE_MEMBER_ID]]
    )
    skipped: list[BulkSkippedOut] = Field(description="The rows left out, each with its position and reason.")


class CompensationListIn(MemberListIn):
    """The directory's filters, sort and pages (a screen reads the pay of the very rows it shows), and
    one member by id."""

    id: UUID | None = Field(None, description="Only this staff member, by id.", examples=[EXAMPLE_MEMBER_ID])


class MemberOut(Schema):
    id: UUID = Field(description=D_RECORD_ID, examples=[EXAMPLE_MEMBER_ID])
    first_name: str = Field(description=D_FIRST_NAME, examples=["Lucía"])
    last_name: str = Field(description=D_LAST_NAME, examples=["Martín López"])
    full_name: str = Field(description=D_FULL_NAME, examples=[EXAMPLE_MEMBER])
    email: str | None = Field(description=D_TEAM_EMAIL, json_schema_extra=TEAM_CONTACT)
    phone: str | None = Field(description=D_TEAM_PHONE, json_schema_extra=TEAM_CONTACT)
    employee_number: str = Field(description=D_EMPLOYEE_NUMBER, examples=["E-014"])
    role_id: UUID | None = Field(description=D_RECORD_ROLE_ID, examples=[EXAMPLE_ROLE_ID])
    role_name: str | None = Field(description=D_ROLE_NAME, examples=["Stylist"])
    user_id: UUID | None = Field(
        description="The business user the record hangs from, if any.", examples=[EXAMPLE_USER_ID]
    )
    status: MemberStatus = Field(description=D_STATUS, examples=["active"])
    is_bookable: bool = Field(description=D_BOOKABLE, examples=[True])
    hire_date: dt.date | None = Field(description="Hire date (YYYY-MM-DD); null when not known.", examples=["2024-09-02"])
    color: str = Field(description=D_COLOR, examples=["#E91E63"])


class MemberRowOut(CustomFieldsOnRow, MemberOut):
    """A row of the directory, with the pay its «Rate/h» column shows to whoever may see it."""

    hourly_rate: int | None = Field(
        description="Hourly rate in cents of the business's currency; only to whoever sees the pay.",
        json_schema_extra={**COMPENSATION, "money": True},
        examples=[1250],
    )


class MemberRecordOut(MemberOut):
    specialties: str = Field(description=D_SPECIALTIES, examples=["Balayage and colour correction"])
    bio: str = Field(description=D_BIO, examples=["Ten years colouring hair, trained in Madrid."])
    created_at: dt.datetime = Field(description="When the record was created" + D_MOMENT, examples=[EXAMPLE_MOMENT])
    updated_at: dt.datetime = Field(description="When the record last changed" + D_MOMENT, examples=[EXAMPLE_MOMENT])


class MemberDetailOut(MemberRecordOut):
    """A record as whoever works with the team reads it; one's own (``MemberMineOut``) has no custom fields."""

    custom_fields: list[CustomFieldValueOut] = Field(
        description="The active custom fields with its values; none for whoever does not manage the records."
    )


class MemberMineOut(MemberRecordOut):
    # One's own record: their own contact details, whoever they are.
    email: str = Field(description=D_EMAIL, examples=["lucia.martin@salonaurora.es"])
    phone: str = Field(description=D_PHONE, examples=["+34 612 345 678"])
    hourly_rate: int = Field(
        description="Hourly rate in cents of the business's currency.", json_schema_extra={"money": True}, examples=[1250]
    )
    commission_rate: Decimal = Field(description="Commission, in percent.", examples=["10.00"])


class MineOut(Schema):
    member: MemberMineOut | None = Field(
        description="The caller's own record; null without one."
    )


class CurrentMemberRecordOut(Schema):
    id: UUID = Field(description=D_RECORD_ID, examples=[EXAMPLE_MEMBER_ID])
    full_name: str = Field(description=D_FULL_NAME, examples=[EXAMPLE_MEMBER])


class CurrentMemberOut(Schema):
    member: CurrentMemberRecordOut | None = Field(
        description="The caller's own record, its id and name only; null without one."
    )


class CompensationOut(Schema):
    id: UUID = Field(description=D_RECORD_ID + " A sale names its professional by it.", examples=[EXAMPLE_MEMBER_ID])
    user_id: UUID | None = Field(
        description="The business user the record hangs from; null when none.", examples=[EXAMPLE_USER_ID]
    )
    full_name: str = Field(description=D_FULL_NAME, examples=[EXAMPLE_MEMBER])
    role_id: UUID | None = Field(description=D_RECORD_ROLE_ID, examples=[EXAMPLE_ROLE_ID])
    role_name: str | None = Field(description=D_ROLE_NAME, examples=["Stylist"])
    status: MemberStatus = Field(description=D_STATUS, examples=["active"])
    hourly_rate: int = Field(
        description="Hourly rate in cents of the business's currency.", json_schema_extra={"money": True}, examples=[1250]
    )
    commission_rate: Decimal = Field(description="Commission, in percent.", examples=["10.00"])
    notes: str = Field(description="Private HR notes.", examples=["Prefers morning shifts."])


MemberPage = Page[MemberRowOut]
CompensationPage = Page[CompensationOut]


class MemberStatsOut(Schema):
    total: int = Field(description="Records that are not terminated.", examples=[8])
    active: int = Field(description="Records in status active.", examples=[6])
    on_leave: int = Field(description="Records in status on_leave.", examples=[1])
    inactive: int = Field(description="Records in status inactive.", examples=[1])
    absent_today: int = Field(
        description="People with approved time off covering today.", examples=[2]
    )
    pending_time_off: int = Field(
        description="Time-off requests waiting for an answer.", examples=[3]
    )


class TerminatedOut(Schema):
    id: UUID = Field(description=D_RECORD_ID, examples=[EXAMPLE_MEMBER_ID])
    termination_date: dt.date = Field(
        description="Their last working day (YYYY-MM-DD), in the business's calendar.", examples=["2026-03-31"]
    )
