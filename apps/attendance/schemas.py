"""Input and output schemas of the attendance app's operations (OpenAPI, live params, 422 per field, and
the assistant's tools: every input field carries a ``description``).

Cross-field rules are field validators on the later field (``info.data`` holds the earlier ones), so a
422 names the field to fix. A person is named by id or by name, because the assistant speaks names;
none of the two means the caller. Times travel as ISO 8601: with an offset they are that instant;
without one they are the business's wall clock (``base.business.business_zone``). Durations are seconds.
"""

import datetime as dt
from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints, ValidationInfo, field_validator

from base.business import business_zone
from base.schemas.assistant import A_HANDED_FILE, names, unless_given

T = TypeVar("T")

# Validation messages (English source, Spanish in locale/).
OUT_BEFORE_IN = _("The clock-out must be after the clock-in.")
BOTH_COORDINATES = _("Send both the latitude and the longitude, or neither.")
DATES_ORDER = _("The end date cannot be before the start date.")

RecordStatus = Literal["open", "closed", "needs_review"]
Source = Literal["shared", "personal"]
Radius = Literal[50, 100, 250, 500, 1000]

# The columns the list sorts by, both ways ("-" first = descending); id is always the tie-break.
RECORD_SORTS = (
    "work_date",
    "clock_in_at",
    "clock_out_at",
    "status",
    "member_name",
    "id",
)
RecordSort = Literal[
    tuple(f"{sign}{key}" for key in RECORD_SORTS for sign in ("", "-"))
]


def _text(max_length: int, min_length: int = 0):
    return Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=min_length, max_length=max_length
        ),
    ]


def _business_time(value: dt.datetime) -> dt.datetime:
    """An instant: a time without offset is read on the business's wall clock."""
    if timezone.is_naive(value):
        return timezone.make_aware(value, business_zone())
    return value


MemberName = _text(200, 1)
Search = _text(100)
Reason = _text(500, 3)
Instant = Annotated[dt.datetime, AfterValidator(_business_time)]
Latitude = Annotated[float, Field(ge=-90, le=90)]
Longitude = Annotated[float, Field(ge=-180, le=180)]
Accuracy = Annotated[float, Field(ge=0, le=100_000)]

# Field descriptions shared by several schemas (the assistant reads them).
D_MEMBER_ID = (
    "Id of the staff member to act on. Leave it and `member` empty to act on yourself (your own staff "
    "record); acting on someone else needs the permission to clock others."
)
D_MEMBER = "Name of the staff member to act on (first name, full name or part of it) when the id is not known."
D_LAT = "Latitude of the device at this moment (WGS-84), only when it shares its location."
D_LNG = "Longitude of the device at this moment (WGS-84), only when it shares its location."
D_ACCURACY = "Accuracy of that position, in metres, as the device reports it."
D_SEARCH_PEOPLE = "Text to look for in the person's name."
D_STAFF_ID = "Id of the staff member (their Staff record)."
D_STAFF_NAME = "Full name of the staff member, as Staff has it."
D_SOURCE = (
    "Device it was clocked in from: personal (one marked as someone's own phone) or shared (the counter POS, or any "
    "other)."
)
D_STATUS = (
    "open: clocked in and not out yet; closed: clocked out; needs_review: still open after the review hours "
    "(a forgotten clock-out), waiting for a correction."
)

# Examples (OpenAPI ``examples``): one staff member's working day at a bar in Madrid.
X_MEMBER_ID = "0192a4c1-7d3e-7a10-8b2c-4d5e6f708192"
X_RECORD_ID = "0192f0b3-5e21-7c44-9a61-2b3c4d5e6f70"
X_NOW = "2026-10-06T15:30:00Z"

# The assistant's card names the record a write acts on by these reads (base/assistant/cards.py ``REFERS``), run as whoever
# asks, never by its id; and each datum by the name the screens give it: «Person», as the Records column, and «Working
# day», as «Correct working day» says it.
A_PERSON = names("attendance.person.detail")
#: A person said in the person's words: the card names the one the write's own search finds.
A_PERSON_SAID = names("attendance.person.check", by="member", as_said=True)
A_WORKING_DAY = names("attendance.record.detail")
PERSON = gettext_noop("Person")
WORKING_DAY = gettext_noop("Working day")


class PageIn(Schema):
    limit: int = Field(50, ge=1, le=100, description="How many rows to return (1 to 100).", examples=[20])
    offset: int = Field(0, ge=0, description="How many rows to skip, for the next pages.", examples=[0])


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of this page.")
    total: int = Field(description="Rows that match, over all pages.")
    limit: int = Field(description="How many rows a page holds, as asked.")
    offset: int = Field(description="How many rows were skipped, as asked.")


class EmptyIn(Schema):
    pass


class RecordRefIn(Schema):
    id: UUID = Field(description="The working day's id.", examples=[X_RECORD_ID])


class TerminatedIn(Schema):
    """The payload of ``staff.member.terminated``."""

    id: UUID = Field(
        title=PERSON, description="Id of the staff member who was terminated.", json_schema_extra=A_PERSON
    )


class PersonRefIn(Schema):
    id: UUID = Field(description="Id of the staff member.", examples=[X_MEMBER_ID])


# A person (none = the caller), and where the device is


class MemberRefIn(Schema):
    member_id: UUID | None = Field(
        None, title=PERSON, description=D_MEMBER_ID, json_schema_extra=A_PERSON, examples=[X_MEMBER_ID]
    )
    member: MemberName | None = Field(
        None,
        title=PERSON,
        description=D_MEMBER,
        json_schema_extra=unless_given(A_PERSON_SAID, "member_id"),
        examples=["Ana"],
    )


class PositionIn(MemberRefIn):
    # Titles: the names the assistant's card gives these data, the Settings screen's («Latitude», «Longitude»).
    lat: Latitude | None = Field(None, title=gettext_noop("Latitude"), description=D_LAT, examples=[40.41662])
    lng: Longitude | None = Field(
        None, title=gettext_noop("Longitude"), description=D_LNG, validate_default=True, examples=[-3.70401]
    )
    accuracy_m: Accuracy | None = Field(
        None, title=gettext_noop("Accuracy (m)"), description=D_ACCURACY, examples=[12.5]
    )

    @field_validator("lng")
    @classmethod
    def _both(cls, value: float | None, info: ValidationInfo) -> float | None:
        if "lat" in info.data and (info.data["lat"] is None) != (value is None):
            raise ValueError(str(BOTH_COORDINATES))
        return value


class ClockInIn(PositionIn):
    """Clock in. Whether the device is the counter POS or someone's own phone is not the caller's to
    declare: the Hub knows it from the session's device, as Settings › This device marks it shared or personal; one
    it does not know is the shared one."""


class ClockOutIn(PositionIn):
    pass


class BreakIn(MemberRefIn):
    pass


class CorrectIn(Schema):
    record_id: UUID = Field(
        title=WORKING_DAY,
        description="Id of the working day to correct.",
        json_schema_extra=A_WORKING_DAY,
        examples=[X_RECORD_ID],
    )
    clock_in_at: Instant = Field(
        description="The right clock-in, ISO 8601. Without an offset it is the business's local time.",
        examples=["2026-10-05T09:00:00+02:00"],
    )
    clock_out_at: Instant | None = Field(
        None,
        validate_default=True,
        description="The right clock-out, after the clock-in; empty to leave the day open again.",
        examples=["2026-10-05T17:30:00+02:00"],
    )
    reason: Reason = Field(
        description="Why the day is corrected (3 to 500 characters). Mandatory: it stays in the day's "
        "history and is what an inspector reads.",
        examples=["Forgot to clock out after the lunch service."],
    )

    @field_validator("clock_out_at")
    @classmethod
    def _after(
        cls, value: dt.datetime | None, info: ValidationInfo
    ) -> dt.datetime | None:
        start = info.data.get("clock_in_at")
        if value is not None and start is not None and value <= start:
            raise ValueError(str(OUT_BEFORE_IN))
        return value


class SettingsIn(Schema):
    """Only the fields sent change; a coordinate sent empty clears the workplace."""

    require_location: bool | None = Field(
        None,
        description="Require the location when clocking in from a personal device (never on the counter POS).",
        examples=[True],
    )
    geofence_radius_m: Radius | None = Field(
        None,
        description="How far from the workplace a personal device may clock in: 50, 100, 250, 500 or 1000 m.",
        examples=[100],
    )
    workplace_lat: Latitude | None = Field(
        None, description="Latitude of the workplace; empty to clear it.", examples=[40.4165]
    )
    workplace_lng: Longitude | None = Field(
        None, description="Longitude of the workplace; empty to clear it.", examples=[-3.70379]
    )
    auto_close_after_hours: int | None = Field(
        None,
        ge=1,
        le=24,
        strict=True,
        description="A day still open after this many hours (1 to 24) is flagged for review.",
        examples=[12],
    )


# Lists


class RecordListIn(PageIn):
    search: Search | None = Field(None, description=D_SEARCH_PEOPLE, examples=["Ana"])
    member_id: UUID | None = Field(
        None, description="Keep the days of this staff member (by id).", examples=[X_MEMBER_ID]
    )
    member: MemberName | None = Field(
        None, description="Keep the days of this staff member (by name).", examples=["Luis Pérez"]
    )
    mine: bool = Field(False, description="Keep only your own days.", examples=[True])
    status: RecordStatus | None = Field(
        None,
        description="Keep the days in this status: open, closed or needs_review (forgotten clock-out).",
        examples=["needs_review"],
    )
    date_from: dt.date | None = Field(
        None, description="Keep the days from this business date on (YYYY-MM-DD).", examples=["2026-10-01"]
    )
    date_to: dt.date | None = Field(
        None,
        validate_default=True,
        description="Keep the days up to this business date (YYYY-MM-DD).",
        examples=["2026-10-31"],
    )
    sort: RecordSort = Field(
        "-clock_in_at", description="Column to sort by; a leading «-» sorts descending.", examples=["member_name"]
    )

    @field_validator("date_to")
    @classmethod
    def _in_order(cls, value: dt.date | None, info: ValidationInfo) -> dt.date | None:
        start = info.data.get("date_from")
        if value is not None and start is not None and value < start:
            raise ValueError(str(DATES_ORDER))
        return value


class RecordExportIn(RecordListIn):
    pass


class CorrectionListIn(PageIn):
    record_id: UUID | None = Field(
        None, description="Keep the corrections of this working day.", examples=[X_RECORD_ID]
    )


class PresenceListIn(PageIn):
    search: Search | None = Field(None, description=D_SEARCH_PEOPLE, examples=["Marta"])


class PersonListIn(PageIn):
    search: Search | None = Field(None, description=D_SEARCH_PEOPLE, examples=["Marta"])


# Outputs


class MemberBriefOut(Schema):
    id: UUID = Field(description=D_STAFF_ID, examples=[X_MEMBER_ID])
    name: str = Field(description=D_STAFF_NAME, examples=["Ana López"])


class RecordOut(Schema):
    id: UUID = Field(description="Id of the working day.", examples=[X_RECORD_ID])
    member_id: UUID = Field(description=D_STAFF_ID, examples=[X_MEMBER_ID])
    member_name: str = Field(description=D_STAFF_NAME, examples=["Ana López"])
    work_date: dt.date = Field(description="The business day of the clock-in.", examples=["2026-10-06"])
    clock_in_at: dt.datetime = Field(description="When it was clocked in (UTC).", examples=["2026-10-06T07:00:00Z"])
    clock_out_at: dt.datetime | None = Field(
        description="When it was clocked out (UTC); empty until then.", examples=["2026-10-06T15:00:00Z"]
    )
    status: RecordStatus = Field(description=D_STATUS, examples=["closed"])
    source: Source = Field(description=D_SOURCE, examples=["shared"])
    in_distance_m: float | None = Field(
        description="Metres from the workplace at the clock-in, as the Hub measured them; empty without a position "
        "or a workplace set."
    )
    in_within_radius: bool | None = Field(
        description="Whether the clock-in was within the workplace radius; empty when no distance was measured."
    )
    out_distance_m: float | None = Field(description="Metres from the workplace at the clock-out, as `in_distance_m`.")
    out_within_radius: bool | None = Field(description="Whether the clock-out was within the radius, as the clock-in.")
    location: str = Field(
        description="Both marks in the reader's words («Clocked in inside the radius»); empty without a location."
    )
    note: str = Field(description="Internal note on the day, set only by the platform's support; usually empty.")
    break_count: int = Field(description="How many breaks the day has, the running one included.", examples=[1])
    break_seconds: int = Field(
        description="Seconds of break as of `as_of` (the running one included).", examples=[1800]
    )
    worked_seconds: int | None = Field(
        description="Seconds worked as of `as_of`, breaks taken off; empty for a day waiting for review.",
        examples=[27000],
    )
    worked_time: str | None = Field(
        description="The same time worked as hours and minutes («7:35»); empty for a day waiting for review.",
        examples=["7:30"],
    )
    break_minutes: int = Field(description="Whole minutes of break as of `as_of`, the running one included.")
    break_started_at: dt.datetime | None = Field(description="Start of the break running now (UTC), if any.")
    correction_count: int = Field(description="How many times the day was corrected (see attendance.correction.list).")
    as_of: dt.datetime = Field(description="The moment the durations are counted to (UTC).", examples=[X_NOW])


class BreakOut(Schema):
    id: UUID = Field(description="Id of the break.")
    started_at: dt.datetime = Field(description="When the break started (UTC).", examples=["2026-10-06T11:00:00Z"])
    ended_at: dt.datetime | None = Field(description="When it ended (UTC); empty while it runs.")
    seconds: int = Field(description="Its length, up to now while it runs; 0 on a day waiting for review.")


class RecordDetailOut(RecordOut):
    name: str = Field(
        description="The day as the screens name it, in the reader's language: the person and the business day "
        "(«Ana López · Oct 6, 2026»)."
    )
    in_lat: float | None = Field(
        description="Latitude of the clock-in (WGS-84), kept only when the business requires the location and the "
        "person clocked their own day from a personal device."
    )
    in_lng: float | None = Field(description="Longitude of the clock-in, kept as `in_lat`.")
    in_accuracy_m: float | None = Field(description="Accuracy of the clock-in position in metres, as the device said.")
    out_lat: float | None = Field(description="Latitude of the clock-out, kept as `in_lat`.")
    out_lng: float | None = Field(description="Longitude of the clock-out, kept as `in_lat`.")
    out_accuracy_m: float | None = Field(description="Accuracy of the clock-out position in metres.")
    created_by_name: str = Field(description="Who clocked the day in: the person, or whoever clocked them.")
    created_at: dt.datetime = Field(description="When the day was created (UTC).")
    updated_at: dt.datetime = Field(description="When the day last changed (UTC).")
    breaks: list[BreakOut] = Field(description="The day's breaks, oldest first.")


class TodayOut(Schema):
    date: dt.date = Field(description="Today's date on the business's calendar.", examples=["2026-10-06"])
    worked_seconds: int = Field(description="Seconds worked today, breaks taken off.", examples=[27000])
    break_seconds: int = Field(description="Seconds of break today.", examples=[1800])
    running: Literal["work", "break"] | None = Field(
        description="Which of today's totals is growing now; empty when clocked out.", examples=["work"]
    )


class CurrentOut(Schema):
    member: MemberBriefOut | None = Field(
        description="Your staff record; empty when your user is not linked to one."
    )
    open: RecordOut | None = Field(description="Your working day open now; a forgotten one waiting for review is not.")
    today: TodayOut = Field(description="Today's totals, over every day clocked in today.")
    recent: list[RecordOut] = Field(description="Your last ten working days, newest first.")
    as_of: dt.datetime = Field(description="The moment the totals are counted to (UTC).", examples=[X_NOW])


class CorrectionOut(Schema):
    id: UUID = Field(description="Id of the correction.")
    record_id: UUID = Field(description="Id of the working day corrected.", examples=[X_RECORD_ID])
    old_clock_in_at: dt.datetime = Field(description="The clock-in before the correction (UTC).")
    old_clock_out_at: dt.datetime | None = Field(description="The clock-out before it (UTC); empty if it was open.")
    old_status: RecordStatus = Field(description="The status before it (see the working day's `status`).")
    new_clock_in_at: dt.datetime = Field(description="The clock-in after the correction (UTC).")
    new_clock_out_at: dt.datetime | None = Field(description="The clock-out after it (UTC); empty reopens the day.")
    new_status: RecordStatus = Field(description="The status after it: closed, or open when reopened.")
    reason: str = Field(description="Why it was corrected; the system's reasons read in the reader's language.")
    is_system: bool = Field(description="Whether the system made it (a termination in Staff closed the day).")
    created_by_name: str = Field(description="Who corrected it, the name as it was then; empty for the system.")
    created_at: dt.datetime = Field(description="When the correction was made (UTC).")


class PresenceOut(Schema):
    record_id: UUID = Field(description="Id of the open working day.", examples=[X_RECORD_ID])
    member_id: UUID = Field(description=D_STAFF_ID, examples=[X_MEMBER_ID])
    member_name: str = Field(description=D_STAFF_NAME, examples=["Ana López"])
    clock_in_at: dt.datetime = Field(description="When they clocked in (UTC).", examples=["2026-10-06T07:00:00Z"])
    break_started_at: dt.datetime | None = Field(description="Start of their running break (UTC); empty when working.")
    source: Source = Field(description=D_SOURCE, examples=["personal"])


class PresenceCountOut(Schema):
    count: int = Field(
        description="How many people are clocked in right now, on a break too; a day waiting for review does not "
        "count.",
        examples=[4],
    )


class PersonOut(Schema):
    id: UUID = Field(description=D_STAFF_ID, examples=[X_MEMBER_ID])
    name: str = Field(description=D_STAFF_NAME, examples=["Ana López"])
    status: str = Field(
        description="The staff record's status (active, inactive, on_leave, terminated).",
        json_schema_extra={"choices_of": "staff.status", "enum": ["active", "inactive", "on_leave", "terminated"]},
    )


class ExportOut(Schema):
    filename: str = Field(description="File name, in the exporter's language.", examples=["attendance-2026-10.csv"])
    content_type: str = Field(description="Always text/csv.", examples=["text/csv"])
    rows: int = Field(description="How many working days the file holds, the header row left out.", examples=[84])
    csv: str = Field(description="The file's contents, CSV with a header row.", json_schema_extra=A_HANDED_FILE)


class SettingsOut(Schema):
    require_location: bool = Field(
        description="Whether a personal device must share its location and be within the radius to clock in.",
        examples=[True],
    )
    geofence_radius_m: Radius = Field(description="The allowed distance from the workplace, in metres.", examples=[100])
    workplace_lat: float | None = Field(
        description="Latitude of the workplace (WGS-84); empty until set.", examples=[40.4165]
    )
    workplace_lng: float | None = Field(description="Longitude of the workplace; empty until set.", examples=[-3.70379])
    auto_close_after_hours: int = Field(
        description="After how many hours (1 to 24) a day still open is flagged for review.", examples=[12]
    )
    workplace_set: bool = Field(description="Whether both workplace coordinates are set.", examples=[True])
    saved: bool = Field(
        description="Whether the business saved them; until then, the defaults.", examples=[True]
    )
    updated_at: dt.datetime | None = Field(description="When they were last saved (UTC); empty until then.")


class ReviewOut(Schema):
    flagged: int
    record_ids: list[UUID]


class ClosedOut(Schema):
    record: RecordOut | None


RecordPage = Page[RecordOut]
CorrectionPage = Page[CorrectionOut]
PresencePage = Page[PresenceOut]
PersonPage = Page[PersonOut]
