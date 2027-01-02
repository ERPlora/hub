"""The History: what happened to each ticket, who did it and when."""

import datetime as dt
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.kitchen.schemas.fields import EXAMPLE_TICKET_ID, LogAction, Page, PageIn
from base.who_acted import says_platform


class LogListIn(PageIn):
    search: str | None = Field(
        None, max_length=120, description="Part of the ticket's number or of the notes.", examples=["0012"]
    )
    action: LogAction | None = Field(None, description="Only this action.", examples=["cancelled"])
    ticket_id: UUID | None = Field(
        None, description="Only the history of this kitchen ticket, by its id.", examples=[EXAMPLE_TICKET_ID]
    )
    date_from: dt.date | None = Field(
        None, description="From this day (YYYY-MM-DD, in the business's time zone), included.", examples=["2026-10-01"]
    )
    date_to: dt.date | None = Field(
        None, description="Up to this day (YYYY-MM-DD, in the business's time zone), included.", examples=["2026-10-14"]
    )
    sort: Literal["created_at", "-created_at", "action", "-action"] = Field(
        "-created_at", description="Order; a leading '-' reverses it.", examples=["-created_at"]
    )


class LogOut(Schema):
    id: UUID = Field(description="The entry's id.")
    action: LogAction = Field(description="What happened.")
    ticket_id: UUID = Field(description="The kitchen ticket's id.")
    ticket_number: str = Field(description="The ticket's number.")
    item_name: str = Field(description="The dish, for an action on one dish.")
    station_name: str = Field(description="The station of that dish.")
    actor: str = Field(description="Who did it: a person's name, an API key's or the platform's own mark (empty: the kitchen by itself).")
    by_platform: bool = says_platform("actor", "who")
    who: str = Field(description="Who did it, in the reader's words: the person's or the key's name, or «System».")
    notes: str = Field(description="Its notes (a reason).")
    created_at: dt.datetime = Field(description="When it happened (ISO 8601, in UTC).")


LogPage = Page[LogOut]
