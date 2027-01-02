"""The record of another app a line of Invoicing names, for the assistant's card (``invoice.record.get``)."""

from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import model_validator

from apps.invoice.schemas.fields import EXAMPLE_PRODUCT_ID, EXAMPLE_SERVICE_ID
from base.schemas.assistant import exactly_one

ONE_RECORD = _("Say one record, by its id.")


class RecordRefIn(Schema):
    """One product of Inventory or service of Services a line names, by its id: exactly one."""

    product_id: UUID | None = Field(None, description="A product of Inventory.", examples=[EXAMPLE_PRODUCT_ID])
    service_id: UUID | None = Field(None, description="A service of Services.", examples=[EXAMPLE_SERVICE_ID])

    @model_validator(mode="after")
    def _one(self):
        return exactly_one(self, ONE_RECORD)
