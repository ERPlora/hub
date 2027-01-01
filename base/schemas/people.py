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

    search: str | None = Field(None, max_length=120, description="Only those holding this text, as Employees searches.")


class PersonWaysOut(Schema):
    """How a person gets in: the account always; at the shared tills, a PIN and a badge when the hub keeps them."""

    account: bool
    pin: bool
    badge: bool


class PersonOut(Schema):
    id: str = Field(description="The person in this hub: their account's local name (``saas:<id>``).")
    name: str
    initials: str
    email: str | None = Field(
        description="Their erplora.com address; null for whoever does not see the team's contact details.",
        json_schema_extra=TEAM_CONTACT,
    )
    role: HubRole = Field(description="The role of their invitation, erplora.com's.")
    role_name: str = Field(
        description=(
            "The role that rules what they may do here, in the reader's words: the business's own by its name, else "
            "the one of their invitation."
        )
    )
    ways: PersonWaysOut
    access: str = Field(description="How they get in, in the reader's words («Account + PIN»).")
    entered: bool = Field(description="False: erplora.com names them, and they have not entered this hub yet.")
    me: bool


class SeatsOut(Schema):
    """The places of the plan the SaaS's last photo carries (``plan.max_users``; 0 is none)."""

    known: bool = Field(description="False: no photo with the plan's places yet.")
    used: int
    limit: int | None
    full: bool


class PersonListOut(Schema):
    people: list[PersonOut]
    seats: SeatsOut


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
    person: PersonId = Field(json_schema_extra=names("base.person.detail", by="person"))


class PersonFoundOut(Schema):
    id: str = Field(description="The person in this hub: their account's local name (``saas:<id>``).")
    name: str


class PersonMayOut(Schema):
    """What who asks may change of this person's way in and of their role in this business."""

    remove_pin: bool
    set_badge: bool
    give_role: bool = Field(
        description="Who asks may give them a role of the business, or return them to their invitation's."
    )


#: Why who asks, managing roles, may not give a person a role (the codes of ``base.role.assign``).
RoleRefusal = Literal[*people_rules.ROLE_REFUSALS]


class PersonDetailOut(PersonOut):
    pin_set_at: dt.datetime | None
    badge_set_at: dt.datetime | None
    business_role: str | None = Field(
        description=(
            "The id of the role of the business that rules what they may do (base.role.list); null: their invitation's."
        )
    )
    role_refusal: RoleRefusal | None = Field(
        description="Why who asks may not give them a role; null when they may, or when who asks does not manage roles."
    )
    may: PersonMayOut


class BadgeSetIn(PersonIn):
    badge: str = Field(title=gettext_noop("Badge"), max_length=200, description="The card's number, as the reader types it (4 to 64 characters).")


class MailRecipientOut(Schema):
    """One of the business's people a letter from ERPlora's address may go to, who forwards it."""

    name: str = Field(description="How the business names them.")
    email: str = Field(description="Their email, the one the letter goes to.")
