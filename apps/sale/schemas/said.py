"""Schemas of the reads that find what a write of Sales takes by the words a person said, each with the names that write
gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.sale.schemas.fields import (
    SAY_WHICH_MENU,
    SAY_WHICH_METHOD,
    SAY_WHICH_SERVICE,
    Closed,
    Said,
    _text,
)


def _named(record_id: UUID | None, said: str | None, message: str) -> None:
    if record_id is None and said is None:
        raise ValueError(str(message))


class LineDepartmentIn(Closed):
    department_id: UUID | None = Field(None, description="The section's id.")
    department: _text(60, 1) | None = Field(None, description="The section's name, when its id is not known.")


class LineServiceIn(Closed):
    service_id: UUID | None = Field(None, description="The service's id.")
    service: Said | None = Field(None, description="The service's name, when its id is not known.")

    @model_validator(mode="after")
    def _said(self):
        _named(self.service_id, self.service, SAY_WHICH_SERVICE)
        return self


class LineMenuIn(Closed):
    combo_id: UUID | None = Field(None, description="The menu's id.")
    combo: Said | None = Field(None, description="The menu's name, when its id is not known.")

    @model_validator(mode="after")
    def _said(self):
        _named(self.combo_id, self.combo, SAY_WHICH_MENU)
        return self


class LineDishIn(Closed):
    combo_id: UUID | None = Field(None, description="The id of the line's menu.")
    combo: Said | None = Field(None, description="The name of the line's menu, when its id is not known.")
    group: Said | None = Field(None, description="The course the dish is picked in, when the product is in several.")
    product: Said = Field(description="The SKU or name of the product picked.")

    @model_validator(mode="after")
    def _said(self):
        _named(self.combo_id, self.combo, SAY_WHICH_MENU)
        return self


class MethodSaidIn(Closed):
    method_id: UUID | None = Field(None, description="The payment method's id.")
    method: _text(60, 1) | None = Field(None, description="Its name or its type, when its id is not known.")

    @model_validator(mode="after")
    def _said(self):
        _named(self.method_id, self.method, SAY_WHICH_METHOD)
        return self


class ChargeCustomerIn(Closed):
    customer_id: UUID | None = Field(None, description="The customer's id.")
    customer: _text(200, 1) | None = Field(None, description="The customer's name, phone or email, when the id is not known.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name as the screens show it; empty when nothing was said.")
