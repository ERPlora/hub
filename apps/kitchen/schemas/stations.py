"""The stations: their list, one station and its edit."""

from uuid import UUID

from ninja import Field, Schema

from apps.kitchen.schemas.fields import (
    STATION_COLOUR,
    Destination,
    Hex,
    In,
    Page,
    PageIn,
    PrinterUsage,
    StationRefIn,
    StationScope,
    StationSort,
    _text,
)


class StationListIn(PageIn):
    search: str | None = Field(None, max_length=120, description="Part of the name.", examples=["grill"])
    is_active: bool | None = Field(
        None, description="Only active (true) or inactive (false) stations.", examples=[True]
    )
    sort: StationSort = Field(
        "sort_order", description="Order: a field, «-» first for descending.", examples=["name"]
    )


class StationOut(Schema):
    id: UUID = Field(description="The station's id.")
    name: str = Field(description="Its name.")
    color: str = Field(description="Its colour, #RRGGBB.")
    destination: Destination = Field(
        description="both, display (screen only) or printer (paper only)."
    )
    printer_usage: PrinterUsage = Field(
        description="kitchen or bar: the printer function."
    )
    printer_name: str = Field(
        description="A given printer by its name; empty: the function's."
    )
    sort_order: int = Field(description="Its place.")
    is_active: bool = Field(description="Switched on: it gets only the products and categories routed to it.")
    in_progress: int = Field(description="Its dishes still to cook.")
    routes: int = Field(description="How many products and categories go to it.")
    category_names: list[str] = Field(description="The categories that go to it, by their name, A to Z.")
    product_count: int = Field(description="How many products go to it whatever their category.")


StationPage = Page[StationOut]


class StationIn(In):
    name: _text(80, 1) = Field(description="Its name (Grill).", examples=["Grill"])
    color: Hex = Field(
        "#F97316", title=STATION_COLOUR, description="Its colour, #RRGGBB.", examples=["#DC2626"]
    )
    destination: Destination = Field(
        "both", description="both (screen and paper), display (screen only) or printer (paper only).", examples=["both"]
    )
    printer_usage: PrinterUsage = Field(
        "kitchen", description="The printer function: kitchen or bar.", examples=["kitchen"]
    )
    printer_name: _text(100) = Field(
        "",
        description="One of the business's printers, by its name as Printing lists it; empty: the active printer "
        "of its function.",
        examples=["Grill printer"],
    )
    sort_order: int = Field(0, ge=0, le=10_000, description="Its place in the lists.", examples=[1])
    is_active: bool = Field(
        True, description="Switched on: it gets only the products and categories routed to it.", examples=[True]
    )


class StationPatchIn(StationRefIn):
    name: _text(80, 1) | None = Field(None, description="Its new name.", examples=["Hot line"])
    color: Hex | None = Field(
        None, title=STATION_COLOUR, description="Its colour, #RRGGBB.", examples=["#2563EB"]
    )
    destination: Destination | None = Field(
        None,
        description="both (screen and paper), display (screen only) or printer (paper only).",
        examples=["display"],
    )
    printer_usage: PrinterUsage | None = Field(
        None, description="The printer function: kitchen or bar.", examples=["bar"]
    )
    printer_name: _text(100) | None = Field(
        None,
        description="One of the business's printers, by its name as Printing lists it; empty: the active printer "
        "of its function.",
        examples=["Bar printer"],
    )
    sort_order: int | None = Field(None, ge=0, le=10_000, description="Its place.", examples=[2])
    is_active: bool | None = Field(
        None, description="Switched on: it gets only the products and categories routed to it.", examples=[False]
    )


class StationPrintersIn(In):
    printer_name: _text(100) | None = Field(
        None,
        description="A printer to check by its name: refused when the business has no such printer to offer.",
        examples=["Kitchen printer"],
    )


class StationPrintersOut(Schema):
    names: list[str] = Field(
        description="The printers a station may name: the active ones of Printing that print receipt paper, A to Z. "
        "None while Printing is off."
    )


class StationScopeIn(In):
    station: StationScope


class StationScopeOut(Schema):
    id: UUID | None = Field(description="The station's id; none for every station or for the dishes with no station.")
    name: str = Field(description="The station's name, «No station» or «All stations».")
