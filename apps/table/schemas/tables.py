"""Schemas of the tables of the room (``table.table.*``): naming one, the list, creating one or many, editing one
and moving it on the plan. What the live floor answers of each table is in ``floor``."""

from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field
from pydantic import model_validator

from apps.table.models import (
    BOX,
    MAX_CAPACITY,
    MAX_PLAN,
    MIN_BOX,
)
from apps.table.schemas.fields import (
    A_NEW_TABLES_ZONE_SAID,
    A_NEW_ZONE_SAID,
    A_TABLE,
    A_TABLE_SAID,
    A_TABLE_ZONE_SAID,
    A_ZONE,
    MOVE_TO_ZONE,
    SAY_WHICH_TABLE,
    SAY_WHICH_ZONE,
    TABLE,
    In,
    PageIn,
    Said,
    Shape,
    ShownTableStatus,
    _named,
    _text,
)
from base.attempt_key import AttemptIn

#: The most tables one bulk create makes (the old module's 100).
MAX_BULK = 100

TableSort = Literal[
    "number",
    "-number",
    "name",
    "-name",
    "zone_name",
    "-zone_name",
    "capacity",
    "-capacity",
    "status",
    "-status",
]


Number = _text(20, 1)
Seats = Annotated[int, Field(ge=1, le=MAX_CAPACITY)]
Coordinate = Annotated[int, Field(ge=0, le=MAX_PLAN)]
Side = Annotated[int, Field(ge=MIN_BOX, le=MAX_PLAN)]


class TableRefIn(In):
    id: UUID | None = Field(None, title=TABLE, description="The table's id.", json_schema_extra=A_TABLE)
    table: Said | None = Field(
        None,
        description="The table's number (or its name), when its id is not known, e.g. «4».",
        json_schema_extra={"name_of": "id", **A_TABLE_SAID},
        examples=["4"],
    )
    zone: Said | None = Field(
        None,
        description="The name of the table's zone, when the same number is in several zones.",
        json_schema_extra=A_TABLE_ZONE_SAID,
        examples=["Terrace"],
    )

    @model_validator(mode="after")
    def _said(self):
        _named(self.id, self.table, SAY_WHICH_TABLE)
        return self


class TableListIn(PageIn):
    search: str | None = Field(
        None, max_length=100, description="Part of the table's number or name.", examples=["window"]
    )
    number: str | None = Field(
        None, max_length=20, description="Part of the table's number.", examples=["T1"]
    )
    name: str | None = Field(
        None, max_length=100, description="Part of the table's name.", examples=["Window"]
    )
    zone_id: UUID | None = Field(None, description="Only the tables of this zone.")
    zone: str | None = Field(
        None, max_length=100, description="Only the tables of the zone with this name.", examples=["Terrace"]
    )
    status: ShownTableStatus | None = Field(
        None,
        description="Only the tables available, occupied, reserved, blocked or inactive (out of the service view) "
        "right now, as the list shows them.",
        json_schema_extra={"choices_of": "shown_status"},
        examples=["available"],
    )
    shape: Shape | None = Field(None, description="Only the tables of this shape.", examples=["round"])
    is_active: bool | None = Field(
        None,
        description="Only the active tables (true) or the inactive ones, out of the service view (false).",
        examples=[True],
    )
    in_service: bool | None = Field(
        None,
        description="Only the tables that serve (active, in an active zone): the service view's.",
        examples=[True],
    )
    capacity_min: int | None = Field(None, ge=0, description="Fewest seats.", examples=[4])
    capacity_max: int | None = Field(None, ge=0, description="Most seats.", examples=[6])
    sort: TableSort = Field(
        "number",
        description="Order (numbers in natural order); a leading '-' reverses it.",
        examples=["zone_name"],
    )


class TableIn(AttemptIn, In):
    zone_id: UUID | None = Field(None, description="The zone it goes in.", json_schema_extra=A_ZONE)
    zone: Said | None = Field(
        None,
        description="The name of the zone it goes in, when its id is not known.",
        json_schema_extra=A_NEW_TABLES_ZONE_SAID,
        examples=["Terrace"],
    )
    number: Number | None = Field(
        None,
        description="Its number or name (S1, Terrace A); empty = the first free number of the zone.",
        examples=["T5"],
    )
    name: _text(100) = Field("", description="An optional name.")
    capacity: Seats = Field(4, description="Seats.", examples=[2])
    shape: Shape = Field("square", description="square, round or rectangle.", examples=["round"])
    position_x: Coordinate | None = Field(
        None, description="Where on the plan (pixels); empty = the first free spot.", examples=[120]
    )
    position_y: Coordinate | None = Field(
        None, description="Where on the plan (pixels); empty = the first free spot.", examples=[240]
    )
    width: Side | None = Field(
        None, description=f"Its box on the plan, in pixels ({BOX} by default).", examples=[BOX]
    )
    height: Side | None = Field(
        None, description=f"Its box on the plan, in pixels ({BOX} by default).", examples=[BOX]
    )


class TableBulkIn(In):
    zone_id: UUID | None = Field(None, description="The zone they go in.", json_schema_extra=A_ZONE)
    zone: Said | None = Field(
        None,
        description="The name of the zone they go in, when its id is not known.",
        json_schema_extra=A_NEW_TABLES_ZONE_SAID,
        examples=["Dining room"],
    )
    count: int = Field(
        ge=1, le=MAX_BULK, description=f"How many tables (1 to {MAX_BULK}).", examples=[12]
    )
    prefix: _text(10) = Field(
        "",
        title=gettext_noop("Number prefix"),
        description="What goes before each number, e.g. T for T1, T2…",
        examples=["T"],
    )
    start_number: int = Field(
        1,
        ge=0,
        le=100_000,
        title=gettext_noop("First number"),
        description="The first number.",
        examples=[1],
    )
    capacity: Seats = Field(4, description="Seats of each one.", examples=[4])
    shape: Shape = Field("square", description="square, round or rectangle.", examples=["square"])

    @model_validator(mode="after")
    def _said(self):
        _named(self.zone_id, self.zone, SAY_WHICH_ZONE)
        return self


class TablePatchIn(TableRefIn):
    number: Number | None = Field(None, description="The new number.", examples=["12"])
    name: _text(100) | None = Field(
        None, description="The new name (empty removes it)."
    )
    capacity: Seats | None = Field(None, description="The new seats.", examples=[6])
    shape: Shape | None = Field(None, description="The new shape.", examples=["rectangle"])
    move_to_zone_id: UUID | None = Field(
        None, title=MOVE_TO_ZONE, description="The zone it moves to.", json_schema_extra=A_ZONE
    )
    move_to_zone: Said | None = Field(
        None,
        title=MOVE_TO_ZONE,
        description="The name of the zone it moves to.",
        json_schema_extra=A_NEW_ZONE_SAID,
        examples=["Terrace"],
    )
    blocked: bool | None = Field(
        None,
        description="Out of service (true: nobody is seated there) or back in service (false).",
        examples=[True],
    )
    is_active: bool | None = Field(
        None, description="Active (true) or inactive, out of the service view (false).", examples=[False]
    )


class TableMoveIn(In):
    id: UUID = Field(title=TABLE, description="The table's id.", json_schema_extra=A_TABLE)
    position_x: Coordinate = Field(description="Left edge on the plan, in pixels.", examples=[120])
    position_y: Coordinate = Field(description="Top edge on the plan, in pixels.", examples=[240])
    width: Side | None = Field(
        None, description="Its box's width, in pixels; empty keeps it.", examples=[144]
    )
    height: Side | None = Field(
        None, description="Its box's height, in pixels; empty keeps it.", examples=[BOX]
    )
