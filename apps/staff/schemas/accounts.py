"""Schemas of the accounts: the «Hub user» a staff record can hang from."""

from uuid import UUID

from ninja import Field, Schema

from apps.staff.schemas.fields import EXAMPLE_USER_ID, Page, PageIn, Search


class AccountListIn(PageIn):
    search: Search | None = Field(None, description="Text to look for in the account's name or email.", examples=["marta"])
    user_id: UUID | None = Field(
        None, description="Only this business user (to name the one a record hangs from).", examples=[EXAMPLE_USER_ID]
    )


class AccountOut(Schema):
    user_id: UUID = Field(description="The business user's id, for user_id of a record.", examples=[EXAMPLE_USER_ID])
    name: str = Field(description="Its name, or its email when it has none.", examples=["Marta Ruiz"])


AccountPage = Page[AccountOut]


class AccountCheckIn(Schema):
    user_id: UUID | None = Field(None, description="The account a record would hang from; none checks nothing.")


class AccountCheckOut(Schema):
    id: UUID | None = Field(description="The account found; none when none was sent.")
    name: str = Field(description="Its name, or its email when it has none; empty when none was sent.")
