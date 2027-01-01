"""What the schemas of the table app share: the most guests of a party, the messages, titles and record marks
of several topics, the shape and status of a table, the closed input, naming a record as a person says it, and pages."""

from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints

from base.schemas.assistant import names

T = TypeVar("T")

#: A party may exceed the table's seats (it only warns); this is just a sanity cap.
MAX_GUESTS = 999

SAY_WHICH_ZONE = _("Say which zone: its id, or its name.")
SAY_WHICH_TABLE = _("Say which table: its id, or its number.")

# How the Tables screens name the data the models do not (the assistant's card names each datum by its title).
ZONE_COLOUR = gettext_noop("Zone colour")
DESTINATION_TABLE = gettext_noop("Destination table")
DESTINATION_ZONE = gettext_noop("Destination zone")
MOVE_TO_ZONE = gettext_noop("Move to zone")
# The record a write acts on (its ``id``), as the room's screens call it.
ZONE = gettext_noop("Zone")
TABLE = gettext_noop("Table")
CHECK = gettext_noop("Check")
HOLD = gettext_noop("Hold")

#: The marks of the ids of the records a write names (``names``): the read that names each one, and by what.
A_ZONE = names("table.zone.get")
A_TABLE = names("table.table.get", name=("label",))
A_CHECK = names("table.session.get", name=("label",))
A_SALES_CHECK = names("sale.order.get", by="order_id", name=("label",))
#: A check at no table may have no title: as «Open checks» lists it, by its title or its amount and its hour.
A_BROUGHT_CHECK = names("sale.record.get", by="order_id")
A_CUSTOMER = names("customer.customer.detail")
A_RESERVATION = names("table.hold.by_reservation", by="reservation_id", name=("label",))
A_HOLD = names("table.hold.find", by="source_ref", within=("source",), name=("label",))
A_LINE = names("table.session.line")

# The example ids of the inputs that take nothing but an id (UUIDv7, as every key).
EXAMPLE_CHECK_ID = "019a2f4e-8b1c-7d3e-9f40-5a6b7c8d9e01"
EXAMPLE_ORDER_ID = "019a2f4e-7c2d-7e4f-8a51-6b7c8d9e0f12"
EXAMPLE_LINE_ID = "019a2f4f-1d3e-7f50-9b62-7c8d9e0f1a23"
EXAMPLE_RESERVATION_ID = "019a2e10-4e5f-7a61-8c73-8d9e0f1a2b34"

# Said by words, a check, a table, a zone and a customer are read as the write will find them, so the card names the
# one found («4 (Terrace)» when «4» was said), never only the words; the zone beside a table, as that table's zone.
# Beside the id the write takes its record by, the card neither reads nor shows them (``unless``).
A_CHECK_SAID = names(
    "table.session.get", by="table", within=("zone",), name=("label",), as_said=True, unless=("id",)
)
A_CHECK_ZONE_SAID = names(
    "table.session.get", by="zone", within=("table",), name=("zone_name",), as_said=True, unless=("id",)
)
A_TABLE_SAID = names("table.table.get", by="table", within=("zone",), name=("label",), as_said=True, unless=("id",))
A_TABLE_ZONE_SAID = names(
    "table.table.get", by="zone", within=("table",), name=("zone_name",), as_said=True, unless=("id",)
)
A_ZONE_SAID = names("table.zone.get", by="zone", as_said=True, unless=("id",))
A_SEAT_SAID = names(
    "table.table.find", by="table", within=("zone",), name=("label",), as_said=True, unless=("table_id",)
)
A_SEAT_ZONE_SAID = names(
    "table.table.find", by="zone", within=("table",), name=("zone_name",), as_said=True, unless=("table_id",)
)
A_NEW_TABLES_ZONE_SAID = names("table.zone.find", by="zone", as_said=True, unless=("zone_id",))
A_NEW_ZONE_SAID = names("table.table.new_zone", by="move_to_zone", as_said=True, unless=("move_to_zone_id",))
A_DESTINATION_SAID = names(
    "table.session.destination", by="to_table", within=("to_zone",), name=("label",), as_said=True,
    unless=("to_table_id",),
)
A_DESTINATION_ZONE_SAID = names(
    "table.session.destination", by="to_zone", within=("to_table",), name=("zone_name",), as_said=True,
    unless=("to_table_id",),
)
A_MERGE_TARGET_SAID = names(
    "table.session.merge_target", by="into_table", within=("into_zone",), name=("label",), as_said=True,
    unless=("into_session_id", "into_table_id"),
)
A_MERGE_TARGET_ZONE_SAID = names(
    "table.session.merge_target", by="into_zone", within=("into_table",), name=("zone_name",), as_said=True,
    unless=("into_session_id", "into_table_id"),
)
A_CUSTOMER_SAID = names("table.session.customer", by="customer", as_said=True, unless=("customer_id",))

Shape = Literal["square", "round", "rectangle"]
TableStatus = Literal["available", "occupied", "reserved", "blocked"]
#: A table's status as the list of tables shows it: inactive when it is out of the service view and no check is open at it.
ShownTableStatus = Literal["available", "occupied", "reserved", "blocked", "inactive"]
#: Said of an answer with both statuses, which differ in a table out of the service view.
SHOWN_STATUS_SAID = (
    " Of its two statuses, shown_status is the one the screens show: inactive when the table is out of the service view "
    "with no check open at it, whatever its status."
)


def _text(max_length: int, min_length: int = 0) -> type[str]:
    return Annotated[
        str,
        StringConstraints(
            strip_whitespace=True, min_length=min_length, max_length=max_length
        ),
    ]


Said = _text(100, 1)


class In(Schema):
    """Every input refuses a field it does not declare (a filter or a field that does not exist)."""

    model_config = ConfigDict(extra="forbid")


def _named(value_id, said, message) -> None:
    if value_id is None and not said:
        raise ValueError(str(message))


# ── Pages ────────────────────────────────────────────────────────────────────────────────────────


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


class NoIn(In):
    pass


class DeletedOut(Schema):
    id: UUID = Field(description="The id of what was deleted.")
