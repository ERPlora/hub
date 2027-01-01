"""Schemas of the business's people (``base.person.*``)."""

import datetime as dt
from typing import Annotated, Literal

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field

from base import people as people_rules
from base.models import Membership
from base.schemas.assistant import names
from base.sensitive import TEAM_CONTACT


# ── People and permissions: people ──────────────────────────────────────────────────────────────────────────────────

#: erplora.com's roles of a business, as its photo and its login send them.
HubRole = Literal[*Membership.Role.values]


class PersonListIn(Schema):
    """The people of the business of the request."""

    search: str | None = Field(
        None, max_length=120, description="Only those holding this text, as Employees searches.", examples=["Lucía"]
    )


class PersonWaysOut(Schema):
    """How a person gets in: the account always; at the shared tills, a PIN and a badge when the hub keeps them."""

    account: bool = Field(description="They enter with their erplora.com account: always.", examples=[True])
    pin: bool = Field(description="They have a PIN for the shared tills.", examples=[True])
    badge: bool = Field(description="They have a badge for the shared tills.", examples=[False])


class PersonOut(Schema):
    id: str = Field(
        description="The person in this hub: their account's local name (``saas:<id>``).", examples=["saas:0190f0a1-2b3c-7d4e-8f5a-6b7c8d9e0f1a"]
    )
    name: str = Field(description="Their name.", examples=["Lucía Fernández"])
    initials: str = Field(description="Their initials.", examples=["LF"])
    email: str | None = Field(
        description="Their erplora.com address; null for whoever does not see the team's contact details.",
        examples=["lucia@barmanolo.es"],
        json_schema_extra=TEAM_CONTACT,
    )
    role: HubRole = Field(description="The role of their invitation, erplora.com's.", examples=["hub_employee"])
    role_name: str = Field(
        description=(
            "The role that rules what they may do here, in the reader's words: the business's own by its name, else "
            "the one of their invitation."
        ),
        examples=["Camarero"],
    )
    ways: PersonWaysOut = Field(description="How they get in.")
    access: str = Field(
        description="How they get in, in the reader's words («Account + PIN»).", examples=["Cuenta + PIN"]
    )
    entered: bool = Field(description="False: erplora.com names them, and they have not entered this hub yet.")
    me: bool = Field(description="It is the person who asks.")


class SeatsOut(Schema):
    """The places of the plan the SaaS's last photo carries (``plan.max_users``; 0 is none)."""

    known: bool = Field(description="False: no photo with the plan's places yet.")
    used: int = Field(description="Places taken by the business's people.", examples=[4])
    limit: int | None = Field(description="Places the plan includes; null: no limit.", examples=[5])
    full: bool = Field(description="Every place is taken.", examples=[False])


class PersonListOut(Schema):
    people: list[PersonOut] = Field(description="Every person once, the owner first.")
    seats: SeatsOut = Field(description="The plan's places against the ones taken.")


#: A person of the business, as a write on them takes them.
PersonId = Annotated[
    str,
    Field(
        min_length=1,
        max_length=150,
        title=gettext_noop("Person"),
        description="The ``id`` of a person of ``base.person.list``.",
    ),
]


class PersonIn(Schema):
    person: PersonId = Field(
        examples=["saas:0190f0a1-2b3c-7d4e-8f5a-6b7c8d9e0f1a"],
        json_schema_extra=names("base.person.detail", by="person"),
    )


class PersonFoundOut(Schema):
    id: str = Field(
        description="The person in this hub: their account's local name (``saas:<id>``).", examples=["saas:0190f0a1-2b3c-7d4e-8f5a-6b7c8d9e0f1a"]
    )
    name: str = Field(description="Their name.", examples=["Lucía Fernández"])


class PersonMayOut(Schema):
    """What who asks may change of this person's way in and of their role in this business."""

    remove_pin: bool = Field(description="Who asks may remove their PIN.")
    set_badge: bool = Field(description="Who asks may give them a badge, or remove it.")
    give_role: bool = Field(
        description="Who asks may give them a role of the business, or return them to their invitation's."
    )


#: Why who asks, managing roles, may not give a person a role (the codes of ``base.role.assign``).
RoleRefusal = Literal[*people_rules.ROLE_REFUSALS]


class PersonDetailOut(PersonOut):
    pin_set_at: dt.datetime | None = Field(description="When their PIN was chosen, ISO 8601; null without one.")
    badge_set_at: dt.datetime | None = Field(description="When their badge was given, ISO 8601; null without one.")
    business_role: str | None = Field(
        description=(
            "The id of the role of the business that rules what they may do (base.role.list); null: their invitation's."
        )
    )
    role_refusal: RoleRefusal | None = Field(
        description="Why who asks may not give them a role; null when they may, or when who asks does not manage roles."
    )
    may: PersonMayOut = Field(description="What who asks may change of their way in and of their role.")


class BadgeSetIn(PersonIn):
    badge: str = Field(
        title=gettext_noop("Badge"),
        max_length=200,
        description="The card's number, as the reader types it (4 to 64 characters).",
        examples=["04A3B2C1D5"],
    )


class MailRecipientOut(Schema):
    """One of the business's people a letter from ERPlora's address may go to, who forwards it."""

    name: str = Field(description="How the business names them.")
    email: str = Field(description="Their email, the one the letter goes to.")
