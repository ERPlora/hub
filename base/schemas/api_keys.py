"""Schemas of the business's API keys (``base.api_key.*``) and its API's documentation (``base.api_doc.*``)."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field

from base.schemas.assistant import names
from base.who_acted import PersonName


# ── People and permissions: the business's API keys and its API's documentation ───────────────────────────────────


class ApiKeyListIn(Schema):
    """No input: the keys of the business of the request."""


#: What a key may do on an app (``base.api_actions``).
Action = Annotated[Literal["read", "create", "update", "delete"], Field(json_schema_extra={"choices_of": "api_action"})]
#: Per app (its id), or ``"*"`` for every app of the business, also the ones it adds later: the actions given there.
Scopes = dict[str, list[Action]]


class ApiKeyOut(Schema):
    id: UUID = Field(description="The key's id.", examples=["0190f4b1-2d3e-7a8b-9c0d-1e2f3a4b5c6d"])
    name: str = Field(
        description="The name the business gave it, after the system that uses it.", examples=["Tienda online"]
    )
    prefix: str = Field(
        description="The token's first characters, to tell it apart; never the whole token.",
        examples=["erpk_live_Xb7QmR2k"],
    )
    scopes: Scopes = Field(
        description='What it may do: per app, or "*" for every app, the actions given there.',
        examples=[{"inventory": ["read"], "sale": ["read", "create"]}],
    )
    rate_per_minute: int = Field(description="The most requests a minute it may make.", examples=[60])
    created_by: PersonName = Field(description="Who made it, by name.", examples=["Manolo García"])
    created_at: dt.datetime = Field(description="When it was made, ISO 8601 with its UTC offset.")
    rotated_at: dt.datetime | None = Field(description="When its token was last replaced; null if never.")
    last_used_at: dt.datetime | None = Field(description="When a request last came with it; null if never.")
    revoked_at: dt.datetime | None = Field(description="When it was revoked, for good; null while it works.")


class ApiAppOut(Schema):
    """An app this business has that publishes operations, and what a key may do on it."""

    id: str = Field(description="The app's id, the key of the scopes.", examples=["inventory"])
    name: str = Field(description="The app's name, in the person's language.", examples=["Inventario"])
    actions: list[Action] = Field(
        description="What it publishes: read for its queries; create, update and delete.",
        examples=[["read", "create", "update", "delete"]],
    )


class ApiKeyListOut(Schema):
    keys: list[ApiKeyOut] = Field(description="Every key of the business, the newest first, the revoked ones too.")
    apps: list[ApiAppOut] = Field(description="The apps of the business a key can reach, with what each publishes.")
    grantable: Scopes = Field(
        description='The most who asks may give a key: per app, and on "*" (every app), what they may do there.'
    )


class ApiKeyCreateIn(Schema):
    name: str = Field(
        max_length=80, description="A name to tell it apart, after the system that uses it.", examples=["Tienda online"]
    )
    rate_per_minute: int = Field(
        60, ge=1, le=10_000, description="The most requests a minute it may make.", examples=[120]
    )
    scopes: Scopes = Field(
        description='What it may do: per app, or "*" for every app, the actions given there; never more than who '
        "makes it may do.",
        examples=[{"inventory": ["read"], "sale": ["read", "create"]}, {"*": ["read"]}],
    )


class ApiKeyIdIn(Schema):
    id: UUID = Field(
        title=gettext_noop("API key"),
        description="The key's id, as the list of keys gives it.",
        examples=["0190f4b1-2d3e-7a8b-9c0d-1e2f3a4b5c6d"],
        json_schema_extra=names("base.api_key.detail"),
    )


class ApiKeyTokenOut(Schema):
    """A key just made or rotated, with its whole token: the only time it is shown."""

    key: ApiKeyOut = Field(description="The key, as the list shows it.")
    token: str = Field(
        description="The whole token, sent as Authorization: Bearer on each request; the Hub keeps only its digest.",
        examples=["erpk_live_Xb7QmR2kP9sT4vW1yZ3aC5eG7iK9mO1qS3uW5yA7cE9"],
    )


class ApiKeyRevokeOut(Schema):
    key: ApiKeyOut = Field(description="The key, now revoked: it stays listed for the record.")



# ── People and permissions: the API's documentation ────────────────────────────────────────────────────────────────


class ApiDocIn(Schema):
    """No input."""


class ApiDocOut(Schema):
    document: dict = Field(
        description="The OpenAPI document of what this business's apps publish.",
        examples=[{"openapi": "3.1.0", "info": {"title": "ERPlora Hub API", "version": "1"}, "paths": {}}],
    )
    apps: list[ApiAppOut] = Field(description="The apps in it (its tags), by name.")


class ApiDocSettingsIn(Schema):
    """No input."""


class ApiDocSettingsOut(Schema):
    docs_enabled: bool = Field(
        description="Whether the business shows its API's documentation; it comes hidden.", examples=[False]
    )
    can_change: bool = Field(description="Whether who asks may change it (who runs the business).")


class ApiDocSettingsUpdateIn(Schema):
    docs_enabled: bool = Field(description="true shows the API's documentation; false hides it.", examples=[True])

