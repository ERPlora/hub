"""What the reads of ``queries/said.py`` take and answer: the customer of an invoice or of a quote as their writes take
them, and the record each one finds."""

from typing import Annotated, Literal
from uuid import UUID

from ninja import Field, Schema
from pydantic import BeforeValidator

from apps.invoice.schemas.fields import CUSTOMER_ID, CUSTOMER_REF, _blank_to_none, _text


class DocumentCustomerIn(Schema):
    """The customer a document is made out to: their card by its id or by what a person said of them. An empty id is
    no card (a quote's change unlinks the one it has; its conversion issues the invoice to the one the words name)."""

    customer_id: UUID | Literal[""] | None = Field(None, description=CUSTOMER_ID)
    customer: Annotated[_text(200) | None, BeforeValidator(_blank_to_none)] = Field(None, description=CUSTOMER_REF)


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name as the screens show it: a document's or a sale's number, a customer's name.")
