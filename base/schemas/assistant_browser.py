"""Schemas of the assistant that works from the browser (``base.assistant.browser_turn``)."""

from typing import Any

from ninja import Field, Schema

from .assistant import AssistantPageToolIn, AssistantTurnOut
from base.schemas.assistant import SYSTEM_DATUM


class BrowserTurnIn(Schema):
    """A round of the model: the whole conversation, the instructions, the index of the operations and the tools, all
    made by the browser."""

    messages: list[dict[str, Any]] = Field(
        min_length=1,
        max_length=1000,
        description="The whole conversation, oldest first, in the chat format of role and content.",
        examples=[[{"role": "user", "content": "Pon la caña a 2,20 €"}]],
    )
    instructions: str = Field(
        json_schema_extra=SYSTEM_DATUM, max_length=50_000, description="The model's instructions, as the browser made them."
    )
    index: str = Field(
        json_schema_extra=SYSTEM_DATUM,
        max_length=30_000,
        description="The index of the operations the model may read about, one line per app.",
        examples=["inventory: product(list, create!); category(list)"],
    )
    page_tools: list[AssistantPageToolIn] = Field(json_schema_extra=SYSTEM_DATUM,
        default_factory=list, max_length=18, description="The browser's own tools and those of the open page."
    )
    page_now: dict[str, Any] = Field(json_schema_extra=SYSTEM_DATUM,
        default_factory=dict,
        description="What the open page said of itself when the person sent the message, by the tool that says it.",
    )
    continuation: str | None = Field(
        json_schema_extra=SYSTEM_DATUM, default=None, max_length=4096, description="The previous round's continuation."
    )


class BrowserTurnOut(AssistantTurnOut):
    """The round made ready (the route streams it, ``text/event-stream``). The Hub ran nothing and nothing waits."""

    index: str = Field(description="The index of the operations, as it goes to the model this round.")
