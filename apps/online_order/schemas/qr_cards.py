"""The tables' QR cards as one PDF: which tables, and the file."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict

#: The most tables one PDF is asked for by id, and the most cards it holds.
MAX_CARDS = 500


class QrCardsIn(Schema):
    model_config = ConfigDict(extra="forbid")

    table_ids: list[UUID] | None = Field(
        None,
        max_length=MAX_CARDS,
        description="Only these tables, by id; without them, every table. A table without a QR yet is left out.",
    )


class QrCardsPdfOut(Schema):
    filename: str
    content_type: str
    content_base64: str
