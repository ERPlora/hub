"""The types, texts and record marks the schemas of Appointments share, their pages and the closed input."""

from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints

from base.schemas.assistant import names

T = TypeVar("T")

#: A booking lasts at most a day.
MAX_MINUTES = 1440
#: Services in one appointment, times in one batch, appointments in one bulk delete.
MAX_SERVICES = 10
MAX_BATCH = 50
MAX_BULK_DELETE = 100

#: How the assistant's card names an appointment, a repeating appointment, a blocked period and what booking one takes,
#: by what their reads answer and never by an id (base/assistant/cards.py).
AN_APPOINTMENT = names("appointment.appointment.get", name=("label",))
#: An appointment sent by its number when its id is not known: the card says it as by its id, and leaves it to the id
#: when both come.
BY_ITS_NUMBER = {"name_of": "id", **names("appointment.appointment.get", by="number", name=("label",), unless=("id",))}
#: The same, on the writes of Appointments: read as they find it, and as they check it before their card.
NUMBER_SAID = {"name_of": "id", **names("appointment.appointment.find", by="number", name=("label",), unless=("id",))}
A_SERIES = names("appointment.recurring.get", name=("label",))
A_BLOCK = names("appointment.blocked_time.get", name=("label",))
A_CUSTOMER = names("customer.customer.detail")
A_SERVICE = names("service.service.get")
A_MEMBER = names("staff.member.detail", name=("full_name",))
#: Said by words, a professional and a service are read as the write will find them, so the card names the one found
#: («Bea Ruiz» when «bea» was said), never only the words. Beside the id the write takes it by, the card neither reads
#: nor shows them (``unless``).
A_STAFF_SAID = names("appointment.staff.find", by="staff", as_said=True, unless=("staff_id",))
A_SERVICE_SAID = names("appointment.service.find", by="service", as_said=True, unless=("service_id",))
A_CUSTOMER_SAID = names("appointment.customer.find", by="customer", as_said=True, unless=("customer_id",))
#: The customer who asks herself to cancel or move her appointment: the write takes her only then, so the card neither
#: names nor says anybody when the team does it.
A_CUSTOMER_ASKING = names(
    "appointment.customer.asking", by="customer", within=("on_behalf_of_customer",), unless=("customer_id",)
)
#: An appointment's status in an answer of an app that requires this one, named as these screens name it.
OF_STATUS = {"choices_of": "appointment.status"}
#: What the card calls them, as their lists call one (or many): «Cita», «Citas», «Cita periódica»; a blocked period,
#: which no list shows, as this app's catalog calls one («Bloqueo»).
T_APPOINTMENT = gettext_noop("Appointment")
T_APPOINTMENTS = gettext_noop("Appointments")
T_SERIES = gettext_noop("Repeating appointment")
T_BLOCK = gettext_noop("Blocked period")

SAY_WHAT_TO_EDIT = _("Say what to change.")
END_BEFORE_START = _("The end cannot be before the start.")

Status = Literal[
    "pending", "confirmed", "in_progress", "completed", "cancelled", "no_show"
]
Source = Literal["counter", "phone", "online", "whatsapp"]


def _text(max_length: int, min_length: int = 0) -> type[str]:
    return Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=min_length, max_length=max_length
        ),
    ]


Said = _text(200, 1)
#: A professional by their name, when their id is not known: the card reads them as the write will find them.
StaffSaid = Annotated[Said | None, Field(json_schema_extra=A_STAFF_SAID)]
Note = _text(2000)
Reason = _text(500)
Minutes = Annotated[int, Field(ge=1, le=MAX_MINUTES)]


class In(Schema):
    """Every input refuses a field it does not declare (a filter or a field that does not exist)."""

    model_config = ConfigDict(extra="forbid")


class PageIn(In):
    limit: int = Field(
        50, ge=1, le=100, description="How many rows to return (1 to 100)."
    )
    offset: int = Field(
        0, ge=0, description="How many rows to skip, to read the next pages."
    )


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of this page.")
    total: int = Field(description="How many rows match, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The rows skipped before this page.")


D_START = "When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone."
D_DURATION = "How many minutes it lasts; empty = the sum of its services (each the professional's own length if set)."
D_SERVICES = (
    "The services, in order (e.g. a cut then a colour), each by its id or its name."
)
D_CONFIRM_OVERLAP = "True only after the person saw the overlapping appointments and chose to book anyway (front desk only)."
#: How the assistant's card names the data no model of Citas names (hub#637): never the title pydantic makes up.
BOOK_EVEN_IF_IT_OVERLAPS = gettext_noop("Book even if it overlaps")


class NoIn(In):
    pass


class DeletedOut(Schema):
    id: UUID
