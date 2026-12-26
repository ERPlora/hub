"""What Appointments asks the till about an appointment's charges."""

from uuid import UUID

from ninja import Field, Schema


class AppointmentSalesIn(Schema):
    appointment_id: UUID = Field(description="The appointment, of Appointments.")


class AppointmentSalesOut(Schema):
    is_open: bool = Field(description="A check of it is still open: what is left on it can be charged.")
    is_settled: bool = Field(description="A check of it was charged until nothing was left on it, by a sale not voided or by several.")
    sale_id: UUID | None = Field(description="The last sale of it that is not voided.")
    charged: list[UUID] = Field(description="The service of each line paid by a sale that is not voided.")
    voided: list[UUID] = Field(description="The service of each line whose sale was voided.")
    taken_off: list[UUID] = Field(description="The service of each line taken off, unpaid, a check of it that was charged.")
