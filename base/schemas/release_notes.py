"""What is new in ERPlora (``base.release_note.list``): a page of the notes the version running ships."""

import datetime as dt
from typing import Literal

from ninja import Schema
from pydantic import Field


class ReleaseNoteListIn(Schema):
    """A page of the release notes, newest first."""

    limit: int = Field(default=20, ge=1, le=100, description="How many notes to return (1 to 100).", examples=[20])
    offset: int = Field(default=0, ge=0, description="How many notes to skip, to read the next pages.", examples=[0])


class ReleaseNoteOut(Schema):
    """One change the business notices, in the person's language."""

    id: str = Field(description="Stable while the note exists.", examples=["2026-11-19-allergens-on-products"])
    date: dt.date = Field(description="The day the change reached the businesses, YYYY-MM-DD.", examples=["2026-11-19"])
    kind: Literal["new", "improved", "fixed"] = Field(
        description="new: something new; improved: an improvement; fixed: a fix.",
        examples=["new"],
        json_schema_extra={"choices_of": "release_kind"},
    )
    title: str = Field(description="The change, in a few words.", examples=["Alérgenos en cada producto"])
    body: str = Field(description="What the person can do now, in a sentence or two of plain text.")


class ReleaseNoteListOut(Schema):
    items: list[ReleaseNoteOut] = Field(description="The page asked, newest first.")
    total: int = Field(description="How many notes there are, beyond this page.", examples=[42])
