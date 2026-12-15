"""Schemas of the reads that find what a write of Appointments takes by the words a person said, each with the names
that write gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema

from apps.appointment.schemas.fields import In, Said
from apps.appointment.schemas.references import OptionalServices


class StaffSaidIn(In):
    staff_id: UUID | None = Field(None, description="The professional's id.")
    staff: Said | None = Field(None, description="The professional's name, when the id is not known.")


class CustomerSaidIn(In):
    customer_id: UUID | None = Field(None, description="The customer's card id.")
    customer: Said | None = Field(None, description="The customer as a person says it: her name, phone or email.")


class CustomerAskingIn(CustomerSaidIn):
    on_behalf_of_customer: bool = Field(False, description="True when the customer herself asks.")


class ServicesSaidIn(In):
    services: OptionalServices = Field(None, description="The services, in order, each by its id or its name.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name; empty when nothing was said.")


class AppointmentFoundOut(Schema):
    id: UUID = Field(description="The appointment's id.")
    label: str = Field(
        description="How a card names it, in the caller's language: its customer, day, hour and professional."
    )


class ServicesFoundOut(Schema):
    ids: list[UUID] = Field(description="The services' ids, in the order they were said.")
    names: list[str] = Field(description="Their names, in that order.")
