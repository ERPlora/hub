"""Schemas of the roles: their list, writing one, and the one a staff member would take."""

from uuid import UUID

from ninja import Field, Schema

from apps.staff.schemas.fields import (
    A_ROLE,
    D_ROLE,
    D_ROLE_ID,
    EXAMPLE_ROLE_ID,
    ROLE,
    Name,
    Page,
    PageIn,
    Search,
    Text100,
    Text500,
    _both_ways,
)
from base.schemas.shapes import Colour

#: The largest role order the database column (a 4-byte integer) holds.
MAX_ORDER = 2_147_483_647

ROLE_SORTS = (
    "name",
    "description",
    "color",
    "order",
    "is_active",
    "member_count",
    "id",
)

RoleSort = _both_ways(ROLE_SORTS)


class RoleListIn(PageIn):
    search: Search | None = Field(
        None, description="Text to look for in the name or the description.", examples=["stylist"]
    )
    is_active: bool | None = Field(
        None, description="Keep only the active (true) or the retired (false) roles.", examples=[True]
    )
    color: Colour | None = Field(
        None, description="Keep the roles with this colour (#RRGGBB).", examples=["#9C27B0"]
    )
    member_count_min: int | None = Field(
        None, ge=0, description="Keep the roles with at least this many active people.", examples=[1]
    )
    member_count_max: int | None = Field(
        None, ge=0, description="Keep the roles with at most this many active people.", examples=[5]
    )
    sort: RoleSort = Field(
        "name", description="Column to sort by; a leading '-' sorts descending.", examples=["-member_count"]
    )


class RoleIn(Schema):
    name: Name = Field(
        description="Name of the role, unique in the business (e.g. «Stylist»).", examples=["Stylist"]
    )
    description: Text500 = Field("", description="What the role does (optional).", examples=["Cuts, colour and styling."])
    color: Colour = Field("", description="Colour as #RRGGBB; empty for none.", examples=["#9C27B0"])
    order: int = Field(0, ge=0, le=MAX_ORDER, description="Position among the roles (0 first).", examples=[1])


class RolePatchIn(Schema):
    """Only the fields sent are changed; ``null`` leaves a field as it is."""

    id: UUID = Field(title=ROLE, description="The role's id.", json_schema_extra=A_ROLE, examples=[EXAMPLE_ROLE_ID])
    name: Name | None = Field(None, description="New name.", examples=["Senior stylist"])
    description: Text500 | None = Field(None, description="New description.", examples=["Colour and training."])
    color: Colour | None = Field(None, description="New colour as #RRGGBB.", examples=["#3F51B5"])
    order: int | None = Field(None, ge=0, le=MAX_ORDER, description="New position among the roles.", examples=[2])
    is_active: bool | None = Field(
        None,
        description="false retires the role (no longer offered); true brings it back.",
        examples=[False],
    )


class RoleOut(Schema):
    id: UUID = Field(description="The role's id.", examples=[EXAMPLE_ROLE_ID])
    name: str = Field(description="Name of the role.", examples=["Stylist"])
    description: str = Field(description="What the role does; empty for none.", examples=["Cuts, colour and styling."])
    color: str = Field(description="Colour as #RRGGBB; empty for none.", examples=["#9C27B0"])
    order: int = Field(description="Position among the roles (0 first).", examples=[1])
    is_active: bool = Field(description="false when the role is retired: it is no longer offered.", examples=[True])
    member_count: int = Field(description="Active people with this role.", examples=[3])


class RoleResolveIn(Schema):
    """The role a member would take, as staff.member.create takes it: by id or by name."""

    role_id: UUID | None = Field(None, description=D_ROLE_ID)
    role: Text100 | None = Field(None, description=D_ROLE)


class RoleSaidIn(Schema):
    """The role a change of a record gives by its name, as staff.member.update takes it over its id."""

    role: Text100 | None = Field(None, description=D_ROLE)


class RoleResolveOut(Schema):
    id: UUID | None = Field(description="The role's id; none when no role was given.")
    name: str | None = Field(description="The role's name; none when no role was given.")


RolePage = Page[RoleOut]
