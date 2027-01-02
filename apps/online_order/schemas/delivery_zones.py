"""Schemas of the delivery zones: the postal codes each one delivers to, its minimum order and its delivery charge."""

from typing import Annotated
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, ConfigDict, StringConstraints

from base.schemas.assistant import names

from . import MONEY, PostalCode

#: The most a zone's minimum or fee holds: the largest whole number its column keeps.
MAX_AMOUNT = 2_147_483_647
#: The most postal codes one zone is written with at once.
MAX_POSTAL_CODES = 1000


#: A zone's postal codes, once each and in order.
PostalCodes = Annotated[
    list[PostalCode], Field(min_length=1, max_length=MAX_POSTAL_CODES), AfterValidator(lambda codes: sorted(set(codes)))
]
ZoneName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
Amount = Annotated[int, Field(ge=0, le=MAX_AMOUNT, json_schema_extra=MONEY)]
POSTAL_CODES = "The postal codes it delivers to, as the customer writes them; each one in one zone at most."
MINIMUM = (
    "What the dishes must add up to as the customer pays them, VAT included, in cents and without the delivery charge; 0, "
    "no minimum."
)
FEE = (
    "What delivering costs, in cents, as the business writes its prices: VAT included, or without it when its prices do not "
    "carry it; 0, free."
)
#: The name a card gives the zone's postal codes, which no model field names.
POSTAL_CODES_TITLE = gettext_noop("Postal codes")


class DeliveryZoneListIn(Schema):
    model_config = ConfigDict(extra="forbid", json_schema_extra={"examples": [{"limit": 50}]})

    limit: int = Field(50, ge=1, le=100, description="How many zones to return (1 to 100).")
    offset: int = Field(0, ge=0, description="How many zones to skip, to read the next pages.")


class DeliveryZoneIn(Schema):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"examples": [{"name": "Centre", "postal_codes": ["28012", "28013"], "min_order": 1500, "delivery_fee": 250}]},
    )

    name: ZoneName = Field(description="The zone's name, e.g. Centre.")
    postal_codes: PostalCodes = Field(title=POSTAL_CODES_TITLE, description=POSTAL_CODES)
    min_order: Amount = Field(0, description=MINIMUM)
    delivery_fee: Amount = Field(0, description=FEE)


class DeliveryZoneRefIn(Schema):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"examples": [{"id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01"}]},
    )

    id: UUID = Field(
        title=gettext_noop("Delivery zone"),
        description="The delivery zone, by its id (find it with online_order.delivery_zone.list).",
        json_schema_extra=names("online_order.delivery_zone.get"),
    )


class DeliveryZonePatchIn(DeliveryZoneRefIn):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01",
                    "postal_codes": ["28012", "28013", "28014"],
                    "delivery_fee": 300,
                },
            ],
        }
    )

    name: ZoneName | None = Field(None, description="The new name.")
    postal_codes: PostalCodes | None = Field(
        None,
        title=POSTAL_CODES_TITLE,
        description="Every postal code of the zone, which replace the ones it has: to add one, send it with the ones "
        "it already has.",
    )
    min_order: Amount | None = Field(None, description=MINIMUM)
    delivery_fee: Amount | None = Field(None, description=FEE)


class DeliveryZoneOut(Schema):
    id: UUID = Field(description="The delivery zone.")
    name: str = Field(description="Its name.")
    postal_codes: list[str] = Field(description="Its postal codes, in order.")
    min_order: int = Field(description=MINIMUM, json_schema_extra=MONEY)
    delivery_fee: int = Field(description=FEE, json_schema_extra=MONEY)


class DeliveryZonePage(Schema):
    rows: list[DeliveryZoneOut] = Field(description="The zones of this page, by name.")
    total: int = Field(description="How many zones there are, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The zones skipped before this page.")


class DeliveryZoneDeletedOut(Schema):
    id: UUID = Field(description="The delivery zone deleted.")
