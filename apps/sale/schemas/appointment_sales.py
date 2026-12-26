"""What Appointments asks the till about an appointment's charges."""

from uuid import UUID

from ninja import Field, Schema


class AppointmentSalesIn(Schema):
    appointment_id: UUID = Field(description="The appointment, of Appointments.")


class AppointmentSalesOut(Schema):
    open_order_id: UUID | None = Field(description="The open check with something of it left to charge.")
    is_settled: bool = Field(
        description="Something of it was charged by a sale not voided, and nothing was left on an open or a voided check."
    )
    sale_id: UUID | None = Field(description="The last sale of it that is not voided.")
    charged: list[UUID] = Field(description="The service of each line paid by a sale that is not voided.")
    voided: list[UUID] = Field(description="The service of each line whose sale was voided and that no later line replaced.")
    taken_off: list[UUID] = Field(description="The service of each line taken off, unpaid, once something of it was charged.")
