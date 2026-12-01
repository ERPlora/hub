"""The settings of the schedule app."""

from ninja import Field, Schema
from pydantic import ConfigDict

from base.weekdays import IsoWeekday


class SettingsOut(Schema):
    week_starts_on: IsoWeekday = Field(description="1 = Monday … 7 = Sunday.")
    hours_confirmed: bool = Field(
        description="Somebody saved a day or confirmed the week."
    )
    timezone: str = Field(
        description="The business's time zone (IANA): the clock the hours are read with."
    )


class SettingsIn(Schema):
    model_config = ConfigDict(extra="forbid")

    week_starts_on: IsoWeekday | None = Field(
        None,
        description="The day the week's table starts on: 1 = Monday … 7 = Sunday.",
    )
