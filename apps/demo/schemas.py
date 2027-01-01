"""Input and output schemas of the demo app's operations (OpenAPI, live params, 422 per field)."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import StringConstraints, ValidationInfo, field_validator

from base.schemas.assistant import names, unless_given

T = TypeVar("T")

Status = Literal["open", "done"]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
LineText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]

# What the assistant's card calls the item a write acts on (its Spanish in this app's catalog), as its screen calls one,
# and the read it names that item by (base/assistant/cards.py ``REFERS``), run as whoever asks, never by its id: by its name,
# as the list and the «Delete» dialog say it. Said by its name, the card reads it by that name too, so it shows the item
# the write will find («Autumn trial» when the person said «autumn»), not only what was said; beside the item's id,
# which the write takes it by instead, the card neither reads nor shows the name (``unless_given``, hub#1272).
T_ITEM = gettext_noop("Item")
AN_ITEM = names("demo.item.detail")
AN_ITEM_BY_NAME = names("demo.item.detail", by="called")
NO_ITEM = _("Say which item: its id or its name.")

# Examples (OpenAPI ``examples``): a bar's Friday delivery, kept as a demo item with its lines.
X_ITEM_ID = "0192f1c4-8a2b-7d3e-9f40-5b6c7d8e9fa1"
X_LINE_ID = "0192f1c6-2b3c-7e4f-8a51-6c7d8e9fa0b2"
X_CLIENT_LINE_ID = "0192f1c5-9d0e-7f1a-b2c3-d4e5f6a7b8c9"
X_ITEM = "Friday delivery"
D_STATUS = "open: the item takes new lines; done: it is closed to them."


# Pages: every list is paginated, limit ≤ 100.


class PageIn(Schema):
    limit: int = Field(50, ge=1, le=100, description="How many items to return (1 to 100).", examples=[20])
    offset: int = Field(0, ge=0, description="How many items to skip, for the next pages.", examples=[0])


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The items of this page.")
    total: int = Field(description="Items that match, over all pages.", examples=[12])
    limit: int = Field(description="How many items a page holds, as asked.")
    offset: int = Field(description="How many items were skipped, as asked.")


# Inputs


class ItemListIn(PageIn):
    search: str | None = Field(
        None, max_length=120, description="A piece of the item's name to look for.", examples=["friday"]
    )
    status: Status | None = Field(None, description="Keep the items in this status. " + D_STATUS, examples=["open"])
    sort: Literal["name", "status", "line_count", "updated_at"] = Field(
        "updated_at", description="Column to sort by.", examples=["name"]
    )
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.", examples=["asc"])


class ItemRefIn(Schema):
    """An item, by its id or, when the id is not known, by its name as a person says it (the exact name, in any case,
    before one that only contains it); the id wins."""

    id: UUID | None = Field(
        None, title=T_ITEM, description="Id of the demo item.", json_schema_extra=AN_ITEM, examples=[X_ITEM_ID]
    )
    # Not ``item``: the assistant ranks a tool higher for each datum the question names, and the cart's and the price
    # lists' lines are called items too, so an ``item`` datum would lift Demo's tools in their requests.
    called: Name | None = Field(
        None,
        validate_default=True,
        title=T_ITEM,
        description="The item's name, when its id is not known.",
        json_schema_extra=unless_given(AN_ITEM_BY_NAME, "id"),
        examples=[X_ITEM],
    )

    @field_validator("called")
    @classmethod
    def _said(cls, value: str | None, info: ValidationInfo) -> str | None:
        """The name is required when the id is not given (and the id itself is valid: a malformed one is its own
        error)."""
        if value is None and "id" in info.data and info.data["id"] is None:
            raise ValueError(str(NO_ITEM))
        return value


class ItemStatsIn(Schema):
    pass


class ItemIn(Schema):
    name: Name = Field(description="The item's name (1 to 120 characters).", examples=[X_ITEM])
    status: Status = Field("open", description=D_STATUS + " Open when not sent.", examples=["open"])
    note: str = Field(
        "", description="A free note on the item; none when not sent.", examples=["Call the supplier by 10:00."]
    )


class ItemPatchIn(ItemRefIn):
    """The item by its id or its name; only the fields sent are changed, ``null`` leaves a field as it is."""

    name: Name | None = Field(
        None, description="The new name; `null` leaves it as it is.", examples=["Saturday delivery"]
    )
    status: Status | None = Field(None, description=D_STATUS + " `null` leaves it as it is.", examples=["done"])
    note: str | None = Field(
        None,
        description="The new note, an empty text clearing it; `null` leaves it as it is.",
        examples=["All checked in."],
    )


class LineIn(ItemRefIn):
    """The item by its id or its name; ``client_line_id`` makes repeating the same line safe."""

    text: LineText = Field(description="What the line says (1 to 200 characters).", examples=["Lemons (kg)"])
    qty: Decimal = Field(
        gt=0,
        max_digits=10,
        decimal_places=3,
        description="The quantity, above zero, up to 3 decimals.",
        examples=["2.5"],
    )
    client_line_id: UUID | None = Field(
        None,
        description="An id the client makes for this line, so that sending it again never adds it twice.",
        json_schema_extra={"attempt_key": True},
        examples=[X_CLIENT_LINE_ID],
    )


# Outputs


class ItemOut(Schema):
    id: UUID = Field(description="Id of the demo item.", examples=[X_ITEM_ID])
    name: str = Field(description="The item's name.", examples=[X_ITEM])
    status: Status = Field(description=D_STATUS, examples=["open"])
    note: str = Field(description="The item's note; empty when it has none.", examples=["Call the supplier by 10:00."])
    line_count: int = Field(description="How many lines it has.", examples=[3])
    updated_at: datetime = Field(
        description="When it last changed, an ISO 8601 instant in UTC.", examples=["2026-10-09T08:15:00Z"]
    )


class LineOut(Schema):
    id: UUID = Field(description="Id of the line.", examples=[X_LINE_ID])
    text: str = Field(description="What the line says.", examples=["Lemons (kg)"])
    qty: Decimal = Field(description="Its quantity, up to 3 decimals.", examples=["2.5"])
    position: int = Field(description="Its place in the item, from 1, in the order the lines were added.", examples=[1])
    client_line_id: UUID | None = Field(description="The id the client gave the line, if it sent one.")


class ItemDetailOut(ItemOut):
    lines: list[LineOut] = Field(description="The item's lines, in the order they were added.")


ItemPage = Page[ItemOut]


class ItemStatsOut(Schema):
    total: int = Field(description="How many demo items there are.", examples=[12])
    open: int = Field(description="How many of them are open.", examples=[9])
    done: int = Field(description="How many of them are done.", examples=[3])
    lines: int = Field(description="How many lines all the items have altogether.", examples=[47])


class ItemCountOut(Schema):
    """How many items there are of a kind: the bell's example counter (its first row brings ``count``)."""

    count: int = Field(description="How many demo items are still open.", examples=[9])


class DeletedOut(Schema):
    id: UUID = Field(description="Id of the demo item deleted.", examples=[X_ITEM_ID])
