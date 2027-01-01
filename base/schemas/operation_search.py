"""The search of the catalogue of operations (``base.operation.find``)."""

from typing import Any

from ninja import Schema
from pydantic import Field


class OperationFindIn(Schema):
    """The same words in both languages of the manuals: the action and the thing it is done to, with their synonyms."""

    english: str = Field(
        min_length=1, max_length=200, description="The words in English.", examples=["refund return money sale"]
    )
    spanish: str = Field(
        min_length=1, max_length=200, description="The same words in Spanish.", examples=["devolver reembolsar dinero venta"]
    )


class OperationFindOut(Schema):
    operations: dict[str, dict[str, Any]] = Field(
        description="The contract of the ones that fit best, by name: what each is for and the JSON Schema of its data."
    )
    tasks: list[str] = Field(
        description=(
            "The tasks of the manual that fit best, each with the operations it calls, in order: `APPOINTMENT-F03 Confirm a "
            "pending appointment: appointment.appointment.list, appointment.appointment.confirm`."
        )
    )
    choose_from: list[str] = Field(
        description="Others that may fit, the best first, `!` on the ones that write, each with what it is for."
    )
