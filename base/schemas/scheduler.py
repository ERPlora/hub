"""What the ``pending`` of a scheduled task answers (``base.scheduler``): from when its task has something to do."""

import datetime as dt

from ninja import Field, Schema


class PendingOut(Schema):
    at: dt.datetime | None = Field(
        description="The first time the scheduled task has something to do; none when nothing waits."
    )
