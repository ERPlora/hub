"""Schemas of the sessions the SaaS opens and of the business's users (``base.session.*``, ``base.hub_user.*``).
``SessionMeOut`` mirrors ``SessionMe`` of packages/ui (shell/session.ts)."""

import datetime as dt
from typing import Literal
from uuid import UUID

from ninja import Schema
from pydantic import Field

from base.schemas.hub_registry import MemberIn


class SessionMeIn(Schema):
    """No input: the session of whoever asks."""


class SessionUser(Schema):
    id: str = Field(
        description="The person's id in the business's database, which every record of the apps names.",
        examples=["0190f3a2-7c1e-7b4d-9a52-3e8f1c6d2b10"],
    )
    label: str = Field(description="The person's name as this business shows it.", examples=["Lucía Fernández"])


class SessionScope(Schema):
    kind: str = Field(description="What the session is on: host, a business's hub.", examples=["host"])
    key: str = Field(description="Which one: the business's address name on erplora.com.", examples=["bar-manolo"])


class MenuItem(Schema):
    path: str = Field(description="The screen's path in the app.", examples=["/sale/pos"])
    label: str = Field(description="The entry's name, in the person's language.", examples=["Vender"])
    icon: str = Field(description="The entry's icon, an Iconify name.", examples=["ion:storefront-outline"])


class MenuGroup(Schema):
    id: str = Field(description="The app's id.", examples=["sale"])
    label: str = Field(description="The app's name, in the person's language.", examples=["Ventas / TPV"])
    items: list[MenuItem] = Field(description="The app's screens this person may open, in menu order.")


class AppState(Schema):
    label: str = Field(description="The app's id.", examples=["inventory"])
    # "off": no right to it (base.entitlement), turned off by the business, or its tables could not be made
    # (base.activation); "activating" while the hub's own database gets its tables.
    state: Literal["on", "activating", "off"] = Field(
        description="on: in use; activating: its tables are being made; off: without its right, turned off or failed.",
        examples=["on"],
    )


class SessionDemo(Schema):
    """The demo the session is in: when it ends (the shell's banner)."""

    expires_at: dt.datetime = Field(
        description="When the demo ends, ISO 8601 with its UTC offset.", examples=["2027-01-15T18:30:00+00:00"]
    )


class SessionAccessIn(Schema):
    pass


class SessionAccessOut(Schema):
    """A fingerprint of what the session may do: it changes exactly when its permissions, the name of its role or what a
    manager may approve for it do."""

    key: str


class SessionMeOut(Schema):
    user: SessionUser | None = Field(description="Who asks; null for an anonymous visitor, who is sent to sign in.")
    scope: SessionScope = Field(description="The business the session is on.")
    permissions: list[str] = Field(
        description="The permissions the person holds here, sorted.", examples=[["sale.add_sale", "sale.view_sale"]]
    )
    menu: list[MenuGroup] = Field(description="The apps in use whose screens the person may open, with those screens.")
    apps: list[AppState] = Field(
        description="Every app the person holds a permission of, and every app not on, with its state."
    )
    locked: dict[str, list[str]] = Field(
        description="Per app, the paths of the menu entries this person may not open.",
        examples=[{"cash_register": ["/cash_register/settings"]}],
    )
    role: str | None = Field(
        description="The name of the role that rules what this person may do, in their language; null without one.",
        examples=["Encargado"],
    )
    approvable: list[str] = Field(
        description="The permissions this person lacks whose commands a manager may approve with their PIN.",
        examples=[["sale.discount_over_limit"]],
    )
    language: str = Field(description="The person's language, a code such as es or en.", examples=["es"])
    demo: SessionDemo | None = Field(description="When the demo ends, on a demo's hub; null on a business's hub.")


class GrantorsIn(Schema):
    """No input: whoever asks."""


class Grantor(Schema):
    name: str = Field(description="Their name, never how to reach them.", examples=["Manolo García"])


class GrantorsOut(Schema):
    """Who can give this person a screen it may not open: by name only, never how to reach them."""

    grantors: list[Grantor] = Field(description="From the top role down; empty when nobody outranks the person.")


class HubUserGetIn(Schema):
    id: UUID = Field(
        description="The person's id in the business's database.", examples=["0190f3a2-7c1e-7b4d-9a52-3e8f1c6d2b10"]
    )


class HubUserOut(Schema):
    id: UUID = Field(description="The person's id in the business's database.")
    name: str = Field(
        description="Their name, else their email, else how the Hub knows them.", examples=["Lucía Fernández"]
    )


class HubUserSyncIn(Schema):
    """The people of the SaaS's photo (``members``), for the business's own database (``base.hub_user.sync``), and
    the SaaS accounts the photo just took out of the business (``left``)."""

    members: list[MemberIn]
    left: list[str] = Field(default_factory=list)


class HubUserSyncOut(Schema):
    made: int = Field(description="People of the photo the business's database did not have yet.")
    updated: int = Field(description="People whose name, email or state changed.")
    left: int = Field(description="People no longer in the business, kept with their name, no longer active.")
    returned: list[str] = Field(description="Usernames of the listed people who had entered before they last left.")


class SessionRevokeIn(Schema):
    """``POST /internal/sessions/revoke``: the SaaS account whose sessions end, on one business (``hub_id``) or on
    every host, the Hub admin's included (without it)."""

    user_id: UUID
    hub_id: UUID | None = None


class SessionRevokeOut(Schema):
    ended: int

