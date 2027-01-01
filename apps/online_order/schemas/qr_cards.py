"""The tables' QR cards: which tables the common QR piece prints, and a table's card sent to the receipt printer by the
assistant."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict

from base.schemas.qr_cards import MAX_CARDS


class TableQrCardsIn(Schema):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"examples": [{"table_ids": ["0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01"]}]},
    )

    table_ids: list[UUID] | None = Field(
        None,
        max_length=MAX_CARDS,
        description="Only these tables, by id; without them, every table. A table without a QR yet is left out.",
    )


class QrPrintOut(Schema):
    job_id: UUID = Field(description="The print job Printing queued, in Printing's queue.")
    printer: str | None = Field(description="The receipt printer that prints the card, as the business named it.")
    waits_for_device: bool = Field(
        description="No device prints that printer now: the card waits in its queue until one set up in Printing › "
        "Devices does."
    )
