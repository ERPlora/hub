"""Schemas of the reads that find what a write of Reservations takes by the words a person said, each with the names
that write gives its data: the assistant's card reads them by those names, and the write checks them before its card."""

from uuid import UUID

from ninja import Field, Schema

from apps.reservation.schemas.fields import A_CUSTOMER, A_HER_RESERVATION_SAID, ON_BEHALF_OF, ZONE, In, Said
from apps.reservation.schemas.reservations import D_ON_BEHALF_OF, D_TABLE, D_TABLE_ID, D_ZONE, ReservationRefIn, guest_said


class HerReservationIn(ReservationRefIn):
    guest: Said | None = guest_said(A_HER_RESERVATION_SAID)
    on_behalf_of: UUID | None = Field(
        None, title=ON_BEHALF_OF, description=D_ON_BEHALF_OF, json_schema_extra=A_CUSTOMER
    )


class BookedTableIn(In):
    table_id: UUID | None = Field(None, description=D_TABLE_ID)
    table: Said | None = Field(None, description=D_TABLE)
    zone: Said | None = Field(None, title=ZONE, description=D_ZONE)


class CustomerSaidIn(In):
    customer_id: UUID | None = Field(None, description="The guest's customer card (an id of Customers).")
    customer: Said | None = Field(None, description="The guest's customer card by name, phone or email.")


class FoundOut(Schema):
    id: UUID = Field(description="The id of the reservation or of the place on the waiting list.")
    label: str = Field(description="Its guest, its day and its time, in the reader's language.")


class FoundCustomerOut(Schema):
    id: UUID | None = Field(description="The customer card's id; none when no card was said.")
    name: str = Field(description="The name on the card; empty without one.")


class BookedTableOut(Schema):
    id: UUID | None = Field(description="The table's id; none when no table was said.")
    label: str = Field(description="The table with its zone, in the reader's language («5 (Terrace)»); empty without one.")
    zone_name: str | None = Field(description="Its zone's name.")
