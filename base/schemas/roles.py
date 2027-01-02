"""Schemas of the business's roles (``base.role.*``): the basic ones of erplora.com and the business's own."""

from typing import Annotated, Literal

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field

from base.schemas.assistant import ReadOn, names
from base.schemas.people import PersonId

#: What a role does with a permission, as ``base.roles`` keeps it.
#: The basic roles of a business, the closed list the people's sheet names; beside them, the key of a role of its own.
BasicRole = Literal["hub_owner", "hub_admin", "hub_manager", "hub_employee", "hub_accountant"]
State = Annotated[Literal["on", "approval", "off"], Field(json_schema_extra={"choices_of": "permission_state"})]
Name = Annotated[str, Field(max_length=80, title=gettext_noop("Name"))]
Description = Annotated[str, Field(max_length=500, title=gettext_noop("Description"))]
STATE = (
    "on: the role does it; approval: only if a manager approves it there and then with their PIN; off: not at all."
)
ROLE_SAID = "A role's key, from base.role.list: hub_owner, hub_admin, hub_manager… for a basic one, an id for the business's own."
#: The mark of a datum that names a role, for the assistant's card to call it as its list does.
NAMED = names("base.role.detail", by="role", name=("label",))
# The role and the person a write on roles takes, read as that write finds them (``base.role.find``, ``base.role.person``):
# the card names the one found, and words several fit, or none, draw no card.
FOUND = names("base.role.find", by="role", name=("label",))
PERSON_FOUND = names("base.role.person", by="person")


class RoleListIn(Schema):
    """The roles of the business of the request."""

    search: str | None = Field(
        None, max_length=120, description="Only those holding this text, as Roles searches.", examples=["camarero"]
    )


class RoleOut(Schema):
    key: str = Field(
        description="A basic role as erplora.com names it (hub_owner…); the business's own, its id.",
        examples=["hub_manager"],
    )
    label: str = Field(description="Its name, in the reader's language for a basic one.", examples=["Encargado"])
    description: str = Field(description="What it is for.", examples=["Lleva el turno: cobra, abre y cierra la caja."])
    origin: Literal["basic", "own"] = Field(description="Where the role comes from: erplora.com or this business.")
    members: int = Field(
        title=gettext_noop("People with this role"), description="How many people of the business have it."
    )
    to_review: bool = Field(
        description="The business's own: an app turned on or a permission added after it was saved is still to look at."
    )
    mine: bool = Field(description="The role that rules what who asks may do: they see it and never change it.")


class RoleRowOut(RoleOut):
    permissions: int = Field(description="How many permissions of the apps of this deployment it gives.")


class RoleListOut(Schema):
    roles: list[RoleRowOut] = Field(description="erplora.com's roles from the top, then the business's own by name.")


class RoleIn(Schema):
    role: str = Field(
        title=gettext_noop("Role"), description=ROLE_SAID, examples=["hub_employee", "0190fe29-de45-7f07-8a19-3a4b5c6d7e8f"], json_schema_extra=FOUND
    )


class RoleDetailIn(Schema):
    role: str = Field(
        title=gettext_noop("Role"), description=ROLE_SAID, examples=["hub_manager", "0190fe29-de45-7f07-8a19-3a4b5c6d7e8f"], json_schema_extra=NAMED
    )
    offset: ReadOn = 0


class RolePermissionOut(Schema):
    permission: str = Field(description="The permission, by its name.", examples=["sale.discount_over_limit"])
    phrase: str = Field(
        description="What the permission lets a person do, in business words and the reader's language."
    )
    state: State = Field(description=STATE)
    approvable: bool = Field(description="A manager can approve it there and then, so a role may leave it to approval.")
    to_review: bool = Field(
        description="The business's own: the role was saved before this permission was there to look at."
    )


class RoleAppOut(Schema):
    app: str = Field(
        description="The app's label; «base» for the business itself and «sensitive» for the sensitive data."
    )
    name: str = Field(description="Its name, in the reader's language.", examples=["Ventas / TPV"])
    permissions: list[RolePermissionOut] = Field(description="Its permissions, with what the role does with each.")


class RoleDetailOut(RoleOut):
    apps: list[RoleAppOut] = Field(
        description="The business first, each app that is on by its name, the sensitive data last."
    )


class RoleCreateIn(Schema):
    # The new role's name goes first: the card's line says its first datum alone, and the role it is based on would
    # read as the new one.
    name: Name = Field(description="The new role's name.", examples=["Camarero de terraza"])
    based_on: str = Field(
        title=gettext_noop("Based on"), description=ROLE_SAID, examples=["hub_employee"], json_schema_extra=NAMED
    )
    description: Description = Field(
        "", description="What it is for.", examples=["Atiende la terraza y cobra sus mesas."]
    )


class RoleUpdateIn(RoleIn):
    name: Name | None = Field(None, description="A new name. Not sent: unchanged.", examples=["Jefe de sala"])
    description: Description | None = Field(None, description="A new description. Not sent: unchanged.")
    states: dict[str, State] | None = Field(
        None,
        title=gettext_noop("What it allows"),
        description=f"The permissions that change, by their name in base.role.detail, each with what it becomes. {STATE}",
        examples=[{"sale.discount_over_limit": "approval", "cash_register.manage_settings": "off"}],
    )


class RoleDeleteOut(Schema):
    key: str = Field(description="The id of the role deleted.", examples=["0190fe29-de45-7f07-8a19-3a4b5c6d7e8f"])


class RoleAssignIn(Schema):
    person: PersonId = Field(examples=["saas:0190f0a1-2b3c-7d4e-8f5a-6b7c8d9e0f1a"], json_schema_extra=PERSON_FOUND)
    role: str = Field(
        title=gettext_noop("Role"),
        description=(
            "The id of a role of the business (base.role.list) to give it to the person; the role of their invitation "
            "(``role`` in base.person.list) to return them to it. Any other basic role is given on erplora.com."
        ),
        examples=["0190fe29-de45-7f07-8a19-3a4b5c6d7e8f", "hub_employee"],
        json_schema_extra=FOUND,
    )


class RoleAssignOut(Schema):
    person: str = Field(
        description="The ``id`` of the person in base.person.list.",
        examples=["saas:0190f0a1-2b3c-7d4e-8f5a-6b7c8d9e0f1a"],
    )
    name: str = Field(description="The person's name.", examples=["Lucía Fernández"])
    role: BasicRole | str = Field(
        description="The key of the role they have now, as base.role.list names it: a basic one, or the business's own.",
        examples=["0190fe29-de45-7f07-8a19-3a4b5c6d7e8f"],
    )
    label: str = Field(description="Its name.", examples=["Camarero de terraza"])
