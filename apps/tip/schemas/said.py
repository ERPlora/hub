"""Schemas of the reads that find what a new tip takes by the words a person said, each with the names its write gives
its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema

from apps.sale.schemas.fields import Closed
from apps.tip.schemas import Said, SaleNumber


class SaleSaidIn(Closed):
    sale_id: UUID | None = Field(None, description="The sale's id.")
    sale: SaleNumber | None = Field(None, description="The sale's number, when its id is not known.")


class MethodSaidIn(Closed):
    method_id: UUID | None = Field(None, description="The payment method's id.")
    method: Said | None = Field(None, description="Its name or its type (cash, card…), when its id is not known.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="The sale's number, or the payment method's name as the screens show it; empty when "
    "nothing was said.")
