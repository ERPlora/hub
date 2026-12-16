"""Schemas of a table's customer cancelling, from its page, an order nobody of the staff has decided yet
(``online_order.public.cancel``)."""

from typing import Literal
from uuid import UUID

from ninja import Schema
from pydantic import ConfigDict, Field


class PublicCancelIn(Schema):
    model_config = ConfigDict(extra="forbid")

    code: str = Field(min_length=1, max_length=32, description="The code the table's QR carries.")
    id: UUID = Field(description="The order, as the send answered it to this phone.")


class PublicCancelledOut(Schema):
    id: UUID = Field(description="The order.")
    status: Literal["cancelled"] = Field(description="cancelled: nobody waits for it and it goes on no check.")
