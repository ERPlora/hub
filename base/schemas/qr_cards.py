"""Schemas of the common QR piece: the cards a source answers, the read a screen names to get them, and the page, the
PDF and the receipt printer's answer the piece gives. The page and the PDF are reads served by GET: the source's params
travel in the query as JSON."""

from typing import Any
from uuid import UUID

from django.utils.translation import gettext_noop
from live.ninja import field_message
from ninja import Field, Schema
from pydantic import ConfigDict, PrivateAttr, TypeAdapter, ValidationError, model_validator
from pydantic_core import InitErrorDetails, PydanticCustomError

from base.schemas.assistant import A_HANDED_FILE

#: The most cards one source gives: a sheet of every table of a large restaurant.
MAX_CARDS = 500

PARAMS = TypeAdapter(dict[str, Any])


class QrCard(Schema):
    title: str = Field(
        min_length=1, max_length=120, description="The card's largest line: «Table 4», the business.", examples=["Mesa 4"]
    )
    detail: str | None = Field(
        None, max_length=120, description="A line under it, when it has one: the table's zone.", examples=["Terraza"]
    )
    scan: str = Field(
        min_length=1, max_length=120, description="What scanning does: «Scan to order».", examples=["Escanea para pedir"]
    )
    url: str = Field(
        min_length=1,
        max_length=2000,
        description="The address its QR opens.",
        examples=["https://bar-manolo.erplora.com/p/bar-manolo/order/7Kq2xZpL"],
    )


class QrCardsOut(Schema):
    """What a source of QR cards answers: a read of an app whose output is this schema."""

    name: str = Field(min_length=1, max_length=120, description="The name of the page and of its PDF.")
    cards: list[QrCard] = Field(
        min_length=1,
        max_length=MAX_CARDS,
        description="Its cards, in their order; a source with none to give refuses and says why.",
    )


class QrCardsIn(Schema):
    model_config = ConfigDict(extra="forbid")

    source: str = Field(
        "",
        max_length=100,
        description="The read that gives the cards, by its name.",
        examples=["online_order.qr_code.cards"],
    )
    params: str = Field(
        "{}",
        title=gettext_noop("Filters"),
        max_length=10_000,
        description="Its params, as a JSON object.",
        examples=['{"table_ids": ["0190fcf6-ab12-7cd4-9e56-0718293a4b5c"]}'],
    )
    _params: dict[str, Any] = PrivateAttr(default_factory=dict)

    @model_validator(mode="after")
    def _its_json(self):
        try:
            self._params = PARAMS.validate_json(self.params)
        except ValidationError as invalid:
            reason = field_message(invalid.errors()[0])
            error: InitErrorDetails = {"type": PydanticCustomError("invalid_json", reason), "loc": ("params",), "input": self.params}
            raise ValidationError.from_exception_data("QrCardsIn", [error]) from None
        return self

    @property
    def asked_params(self) -> dict[str, Any]:
        return self._params


class QrCardsPageOut(Schema):
    html: str = Field(description="The A4 page of the cards, whole: the page the PDF is printed from.")


class QrCardsFileOut(Schema):
    filename: str = Field(
        description="The file's name, in the language of whoever asks for it.", examples=["QR de las mesas.pdf"]
    )
    content_type: str = Field(description="The file's type, a PDF.", examples=["application/pdf"])
    content_base64: str = Field(description="The PDF, in base64.", json_schema_extra=A_HANDED_FILE)


class QrCardsPrintOut(Schema):
    jobs: list[UUID] = Field(description="The print jobs Printing queued, one per card.")
    printer: str | None = Field(
        description="The receipt printer that prints them, as the business named it.", examples=["Barra"]
    )
    waits_for_device: bool = Field(
        description="No device prints that printer now: the cards wait in its queue until one set up in Printing › "
        "Devices does."
    )
