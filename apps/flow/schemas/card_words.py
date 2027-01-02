"""Schemas of the reads that say a condition and a text of an automation as its editor does (``queries/card_words.py``)."""

from typing import Any

from ninja import Field, Schema
from pydantic import Json

from apps.flow.models import EVENT_MAX_LENGTH
from apps.flow.schemas.fields import In


class ConditionIn(In):
    when: Json[dict[str, dict[str, Any]]] = Field(
        description='The comparisons, as JSON: `{"input.total": {"gte": 10000}}`.'
    )
    event: str = Field(
        "", max_length=EVENT_MAX_LENGTH, description="The event that starts the automation, whose data may take a value of a list."
    )


class TextIn(In):
    text: str = Field(max_length=65536, description="A text of a step, with its `{{…}}` data.")


class SaidOut(Schema):
    label: str | None = Field(description="What the editor says; none when it says nothing more than the value itself.")
