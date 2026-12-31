"""The catalogue of operations as the assistant of the browser reads it (``base.operation.index`` and ``describe``)."""

from typing import Any

from ninja import Schema
from pydantic import Field


class OperationIndexIn(Schema):
    """The operations this business can use; it needs no data."""


class OperationIndexOut(Schema):
    index: str = Field(
        description=(
            "A line per app that is on, with its operations by entity, `!` on the ones that write and `[help]` on the "
            "apps with a help."
        )
    )


class OperationDescribeIn(Schema):
    """An app, and which of its operations."""

    app: str = Field(max_length=100, description="The app's id, as the index starts its line.")
    operations: list[str] = Field(
        default_factory=list,
        max_length=20,
        description="The operations to read, as the index names them. Empty: all of the app's.",
    )


class OperationDescribeOut(Schema):
    operations: dict[str, dict[str, Any]] = Field(
        description="The contract of each operation by its name: what it is for and the JSON Schema of its data."
    )
    notes: list[str] = Field(description="What was not told, and why.")
    choose_from: list[str] = Field(
        description="The operations of the app, to name the ones needed; only when no contract is told."
    )
