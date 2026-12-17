"""The tables' QR cards on A4: which tables, and the PDF file or the page the screen frames."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict

from base.schemas.assistant import A_HANDED_FILE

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
    filename: str = Field(description="The file's name, in the language of whoever asks for it.")
    content_type: str = Field(description="The file's type, a PDF.")
    content_base64: str = Field(description="The PDF, in base64.", json_schema_extra=A_HANDED_FILE)


class QrCardsPageOut(Schema):
    html: str = Field(description="The A4 of the cards, a whole HTML page: the page the PDF is printed from.")
