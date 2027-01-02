"""The settings of the schedule app."""

from ninja import Field, Schema
from pydantic import ConfigDict

from apps.schedule.schemas.fields import D_TIMEZONE, EXAMPLE_TIMEZONE
from base.weekdays import IsoWeekday


class SettingsOut(Schema):
    week_starts_on: IsoWeekday = Field(description="The day the week starts on: 1 = Monday … 7 = Sunday.", examples=[1])
    hours_confirmed: bool = Field(
        description="True once somebody saved a day or confirmed the week; false while it is the default week.",
        examples=[True],
    )
    timezone: str = Field(description=D_TIMEZONE, examples=[EXAMPLE_TIMEZONE])


class SettingsIn(Schema):
    model_config = ConfigDict(extra="forbid")

    week_starts_on: IsoWeekday | None = Field(
        None,
        description="The day the week's table starts on: 1 = Monday … 7 = Sunday. Empty: left as it is.",
        examples=[1],
    )
