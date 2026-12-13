"""What the reads of ``queries/said.py`` take and answer: a drawer said by its id or its name, as the writes that take
one name those data, and the session or the drawer found."""

from uuid import UUID

from ninja import Field, Schema

from apps.cash_register.schemas.fields import Closed, Name


class RegisterSaidIn(Closed):
    register_id: UUID | None = Field(None, description="The drawer's id.")
    register_name: Name | None = Field(None, description="Its name, when the id is not known.")


class SessionFoundOut(Schema):
    id: UUID = Field(description="The session's id.")
    number: str = Field(description="Its number, S-AAMMDD-NNNN.")


class DrawerFoundOut(Schema):
    id: UUID | None = Field(description="The drawer's id; empty = no drawer.")
    name: str = Field(description="Its name; empty = no drawer.")
