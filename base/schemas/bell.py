"""The bell of the Home: ``base.bell.counters``."""

import datetime as dt

from live.meta import BellSeverity
from ninja import Schema
from pydantic import Field


class BellCountersIn(Schema):
    """No input: the counters above zero this person may see in this hub."""


class BellCounterOut(Schema):
    key: str = Field(description="«<app>.<counter>», or «base.failed_events».", examples=["appointment.to_confirm"])
    app: str = Field(description="The app that counts it, by id.", examples=["appointment"])
    count: int = Field(description="How many, always above zero.", examples=[3])
    route: str = Field(description="The screen that deals with them.", examples=["/appointment/agenda?to_confirm=1"])
    label: str = Field(description="What it counts, in the person's language.", examples=["Citas por confirmar"])
    icon: str = Field(description="Its icon, an Iconify name.", examples=["ion:calendar-outline"])
    severity: BellSeverity = Field(description="How grave it is; the gravest goes first.", examples=["warning"])
    title: str = Field(
        description="Its heading, with its number, in the person's language.", examples=["3 citas por confirmar"]
    )
    body: str | None = Field(description="One sentence with the consequence; none when the counter says none.")
    action_label: str = Field(
        description="The label of the button that leads to its route.", examples=["Confirmar las citas"]
    )
    due: dt.datetime | None = Field(description="Its deadline, ISO 8601 with its UTC offset; none when it has none.")


class BellCountersOut(Schema):
    counters: list[BellCounterOut] = Field(description="The counters above zero this person may see, gravest first.")
    refresh_every: int | None = Field(
        default=None,
        description="Seconds after which the bell reads its counters again, for one whose figure moves as time passes; "
        "none: only when something changes.",
    )
