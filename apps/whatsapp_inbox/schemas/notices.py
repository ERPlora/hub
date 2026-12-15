"""Schemas of what the inbox tells a person somebody else assigned to them: the bell's count and the device's notices."""

from datetime import datetime
from uuid import UUID

from ninja import Field, Schema


class AssignedCountIn(Schema):
    pass


class AssignedCountOut(Schema):
    count: int = Field(description="Conversations somebody else assigned to the caller that are waiting for an answer.")


class AssignedNoticesIn(Schema):
    since: datetime | None = Field(
        None, description="Only what was assigned from this instant on; empty = the last 24 hours."
    )
    limit: int = Field(20, ge=1, le=100, description="How many, the newest first (1 to 100).")


class AssignedNoticeOut(Schema):
    id: UUID = Field(description="The conversation's id.")
    at: datetime = Field(description="When it was assigned to the caller.")
    display_name: str = Field(
        description="Who: the customer card's name, else her WhatsApp name, else her number (masked to whoever does not "
        "see the customers' contact details)."
    )
    last_message_preview: str = Field(
        description="What the customer wrote last (empty for a photo or a location without a caption)."
    )


class AssignedNoticesOut(Schema):
    rows: list[AssignedNoticeOut] = Field(description="What somebody else assigned to the caller, the newest first.")
