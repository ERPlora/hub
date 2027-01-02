"""The drawers: their list, one of them, a new one and a change of one, named by its id or its name."""

from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.cash_register.schemas.fields import (
    A_DRAWER,
    A_DRAWER_SAID,
    DRAWER,
    DRAWER_ID_EXAMPLE,
    NOTHING_TO_CHANGE,
    SAY_WHICH_DRAWER,
    Closed,
    Name,
    Page,
    PageIn,
)

class RegisterListIn(PageIn):
    search: str | None = Field(
        None, max_length=100, description="Part of the drawer's name, whatever its capitals.", examples=["bar"]
    )
    is_active: bool | None = Field(
        None, description="Only active (true) or inactive (false) drawers; empty = both.", examples=[True]
    )


class RegisterOut(Schema):
    id: UUID = Field(description="The drawer's id.", examples=[DRAWER_ID_EXAMPLE])
    name: str = Field(description="Its name.", examples=["Bar"])
    is_active: bool = Field(description="It can be chosen when opening a session.", examples=[True])


RegisterPage = Page[RegisterOut]


class RegisterIn(Closed):
    name: Name = Field(description="The drawer's name, e.g. Bar; no other drawer may have it.", examples=["Terrace"])


class RegisterGetIn(Closed):
    register_id: UUID = Field(description="The drawer's id.", examples=[DRAWER_ID_EXAMPLE])


class RegisterUpdateIn(Closed):
    register_id: UUID | None = Field(
        None, description="The drawer's id.", json_schema_extra=A_DRAWER, examples=[DRAWER_ID_EXAMPLE]
    )
    register_name: Name | None = Field(
        None, title=DRAWER, description="Its current name, when the id is not known.",
        json_schema_extra={"name_of": "register_id", **A_DRAWER_SAID}, examples=["Terrace"],
    )
    name: Name | None = Field(None, description="Its new name; empty = it keeps its name.", examples=["Front bar"])
    is_active: bool | None = Field(
        None, description="Activate (true) or deactivate (false) it; empty = as it is.", examples=[False]
    )

    @model_validator(mode="after")
    def _named(self):
        if self.register_id is None and self.register_name is None:
            raise ValueError(str(SAY_WHICH_DRAWER))
        if self.name is None and self.is_active is None:
            raise ValueError(str(NOTHING_TO_CHANGE))
        return self
