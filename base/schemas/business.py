"""Schemas of the business's settings (``base.business.get``), its logo (``base.business.logo_set``,
``base.business.logo_remove``) and its locations (``base.location.list``)."""

from uuid import UUID

from ninja import Schema
from pydantic import Field

from base.schemas.profile import LANGUAGE_LIST


# ── Business settings and the hub's context ───────────────


class BusinessIn(Schema):
    """No input: the business of the hub this person is on."""


class BusinessOut(Schema):
    """``base.business.get``: the business as the SaaS registered it, each value named in the person's language."""

    name: str = Field(
        description="The business's name (on ERPlora's own hub, its issuer's legal name); empty in a demo.",
        examples=["Bar Manolo"],
    )
    country: str = Field(
        description="ISO 3166-1 alpha-2; empty in a demo. It no longer changes once the business is ready.",
        examples=["ES"],
    )
    country_name: str = Field(description="The country's name, in the person's language.", examples=["España"])
    timezone: str = Field(
        description="IANA time zone: the business's clock (the deployment's when it has none).",
        examples=["Europe/Madrid"],
    )
    language: str = Field(
        description="The business's language: the one of whoever has not chosen their own.",
        examples=["es"],
        json_schema_extra=LANGUAGE_LIST,
    )
    language_name: str = Field(description="The language's name, in the person's language.", examples=["Español"])
    currency: str = Field(
        description="ISO 4217: the one the business's country pays in (the euro without a country).", examples=["EUR"]
    )
    currency_label: str = Field(description="«EUR · Euro»: the code and its name.", examples=["EUR · Euro"])
    currency_decimals: int = Field(
        description="Decimals of the currency: amounts come in its smallest unit.", examples=[2]
    )
    demo: bool = Field(description="A demo has no business on erplora.com: nothing to change there.")
    settings_url: str = Field(
        description="The business's settings on erplora.com, where an owner or an administrator changes its name, time "
        "zone and language; empty in a demo and on ERPlora's own hub."
    )
    logo_url: str = Field(
        description="Where the business's own address serves its logo; empty = none.",
        examples=["/p/media/0190f1c23b4a7d5e8f60718293a4b5c6/logo/5d41402abc4b2a76.png"],
    )
    logo_print_url: str = Field(
        description="Where the business's own address serves its logo as the receipt printer prints it, in black and "
        "white; empty = none."
    )


class LogoRemoveIn(Schema):
    """No input: the business's logo."""


class BusinessLogoOut(Schema):
    id: str = Field(description="The logo's file; empty = none.", examples=["5d41402abc4b2a76.png"])
    url: str = Field(
        description="Where the business's own address serves the logo; empty = none.",
        examples=["/p/media/0190f1c23b4a7d5e8f60718293a4b5c6/logo/5d41402abc4b2a76.png"],
    )
    print_url: str = Field(description="Where it serves the logo as it prints, in black and white; empty = none.")


# ── Locations ──────────────────────────────────────────────────────────────────────────────────────────────────────


class LocationListIn(Schema):
    """No input."""


class LocationOut(Schema):
    id: UUID = Field(description="The location's id.", examples=["0190f6e8-4b5c-7d6e-8f70-8192a3b4c5d6"])
    name: str = Field(
        description="Its name; the default «Main» in the reader's language while it keeps that name.",
        examples=["Terraza Malasaña"],
    )
    is_default: bool = Field(description="The place the business works in unless another one is chosen.")
    is_active: bool = Field(description="Still in use; false for one no longer used, kept for the record.")


class LocationListOut(Schema):
    locations: list[LocationOut] = Field(description="The default first, then by name.")

