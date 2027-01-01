"""What every schema of the staff app shares: text fields, pages, the messages and marks of several topics, and
naming a staff member by id or by name."""

from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import StringConstraints, ValidationInfo, field_validator

from base.schemas.assistant import names, unless_given

T = TypeVar("T")

# Validation messages (English source, Spanish in locale/).
NO_MEMBER = _("Say which staff member: their id or their name.")
TIME_ORDER = _("The start time must be before the end time.")
END_BEFORE_START = _("The end date cannot be before the start date.")
RANGE_TOO_LONG = _("Ask for at most 731 days at a time.")

#: The longest range staff.availability.for_member answers (two years and a day, as the old module).
MAX_AVAILABILITY_DAYS = 731


# The columns each list sorts by, both ways ("-" first = descending); id is always the tie-break.
def _both_ways(keys: tuple[str, ...]):
    return Literal[tuple(f"{sign}{key}" for key in keys for sign in ("", "-"))]


def _text(max_length: int, min_length: int = 0):
    return Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=min_length, max_length=max_length
        ),
    ]


Name = _text(100, 1)
Text100 = _text(100)
Text500 = _text(500)
Search = _text(100)
MemberName = _text(200, 1)

# Field descriptions shared by several schemas (the assistant reads them).
D_MEMBER_ID = "The staff member's id. Give it, or their name in `member`."
D_MEMBER = "The staff member's name (first name, full name or part of it) when the id is not known."
D_ROLE_ID = (
    "Id of the role (a catalogue label such as «stylist»; it grants no permission)."
)
D_ROLE = "Name of the role, when its id is not known (an active role of this business)."
# What several answers carry.
D_RECORD_ID = "The staff member's id (their staff record)."
D_FULL_NAME = "First name and last name(s)."
D_RECORD_ROLE_ID = "Id of the record's role; null when it has none."
D_ROLE_NAME = "Name of the record's role; null when it has none."
D_MOMENT = " (ISO 8601 date and time, with its time zone)."
D_LOCAL_TIME = " (HH:MM:SS), in the business's local time."
# Examples the schemas show, from a hair salon; every id of the Hub is a UUIDv7.
EXAMPLE_MEMBER_ID = "0193f4a2-7c1e-7b3a-9d2f-5e8c1a4b6d70"
EXAMPLE_MEMBER = "Lucía Martín"
EXAMPLE_ROLE_ID = "0193f4a2-6b0d-7a29-8c1e-4d7b0f3a5c61"
EXAMPLE_USER_ID = "0193f1c8-2e4f-7d61-a0b3-9c5e7f1d2a84"
EXAMPLE_SCHEDULE_ID = "0193f4a3-1a2b-7c3d-8e4f-5a6b7c8d9e01"
EXAMPLE_TIME_OFF_ID = "0193f5b0-3c4d-7e5f-9a6b-7c8d9e0f1a23"
EXAMPLE_MOMENT = "2026-03-02T08:15:00Z"
# The assistant's card names the record a write acts on by these reads (base/assistant/cards.py ``REFERS``), run as whoever
# asks, never by its id. A schedule says whose it is and a time-off request whose, of what kind and which days: everyone
# may have a «Regular schedule», and one person can ask for several absences.
A_MEMBER = names("staff.member.detail", name=("full_name",))
A_ROLE = names("staff.role.detail")
# What a person says of the person or the role a write takes, read as that write finds them (``resolve_member``,
# ``role_for``): the card names the one found, and words several fit, or none, draw no card.
A_MEMBER_SAID = names("staff.member.find", by="member", name=("full_name",), as_said=True, unless=("id",))
A_MEMBER_OF_SAID = names("staff.member.holder", by="member", name=("full_name",), as_said=True, unless=("member_id",))
A_ROLE_SAID = names("staff.role.resolve", by="role", as_said=True, unless=("role_id",))
# A change of a record takes the role said by its name over the one sent by its id: beside it, the id goes unread.
A_NEW_ROLE_SAID = names("staff.role.find", by="role", as_said=True)
A_ROLE_UNLESS_SAID = unless_given(A_ROLE, "role")
# What the card calls the record a write acts on.
MEMBER = gettext_noop("Staff member")
ROLE = gettext_noop("Role")
#: A person of the team by their id, named on the card; or by their name in ``member`` (``_said_by``).
MemberId = Annotated[
    UUID | None,
    Field(title=MEMBER, description=D_MEMBER_ID, json_schema_extra=A_MEMBER, examples=[EXAMPLE_MEMBER_ID]),
]


def _member_named(value: str | None, info: ValidationInfo, id_field: str) -> str | None:
    """``member`` is required when the id is not given (and the id itself is valid)."""
    if value is None and id_field in info.data and info.data[id_field] is None:
        raise ValueError(str(NO_MEMBER))
    return value


def _said_by(id_field: str):
    """The validator of ``member`` in a schema that says a person by ``id_field`` or by their name."""
    return field_validator("member")(lambda value, info: _member_named(value, info, id_field))


# Pages: every list is paginated, limit ≤ 100.


class PageIn(Schema):
    limit: int = Field(
        50, ge=1, le=100, description="How many rows to return (1 to 100).", examples=[20]
    )
    offset: int = Field(
        0, ge=0, description="How many rows to skip, for the next pages.", examples=[20]
    )


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of this page.")
    total: int = Field(description="Rows that match, over all pages.", examples=[12])
    limit: int = Field(description="How many rows a page holds, as asked.", examples=[50])
    offset: int = Field(description="How many rows come before this page.", examples=[0])


class ByIdIn(Schema):
    id: UUID = Field(
        description="The record's id: the role's, the schedule's or the time-off request's, as the operation's "
        "name says.",
        examples=[EXAMPLE_SCHEDULE_ID],
    )


class DeletedOut(Schema):
    id: UUID = Field(description="The id of the record deleted.", examples=[EXAMPLE_SCHEDULE_ID])


# A staff member, by id or by name


class MemberDetailIn(Schema):
    id: MemberId = None
    member: MemberName | None = Field(
        None, validate_default=True, description=D_MEMBER, json_schema_extra={"name_of": "id"},
        examples=[EXAMPLE_MEMBER],
    )

    _named = _said_by("id")


class MemberOfIn(Schema):
    member_id: MemberId = None
    member: MemberName | None = Field(None, validate_default=True, description=D_MEMBER, examples=[EXAMPLE_MEMBER])

    _named = _said_by("member_id")


# The person a write acts on, by id or by name: the name read as the write finds them.
class MemberRefIn(MemberDetailIn):
    member: MemberName | None = Field(
        None, validate_default=True, description=D_MEMBER, json_schema_extra={**A_MEMBER_SAID, "name_of": "id"},
        examples=[EXAMPLE_MEMBER],
    )


# The person a new record is for, by id or by name: the name read as the write finds them.
class SaidMemberOfIn(MemberOfIn):
    member: MemberName | None = Field(
        None, validate_default=True, description=D_MEMBER, json_schema_extra=A_MEMBER_OF_SAID,
        examples=[EXAMPLE_MEMBER],
    )
