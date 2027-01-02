"""Schemas of the packages: the vouchers of the catalog and their lines."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _, gettext_noop
from ninja import Field, Schema
from pydantic import field_validator, model_validator

from apps.service.schemas.fields import (
    A_PERFORMED_SERVICE_SAID,
    A_SERVICE,
    EX_SERVICE,
    SAY_WHICH_SERVICE,
    Cents,
    In,
    LongText,
    Name,
    Order,
    PackageRefIn,
    Page,
    PageIn,
    Said,
    _named,
)

#: Lines of one package, as the old module (255).
MAX_LINES = 255
SERVICE_REPEATED = _("A service is repeated in the lines: each service goes once.")

DiscountType = Literal["percentage", "fixed"]
PackageStatus = Literal["active", "archived", "deleted"]
PackageSort = Literal[
    "sort_order",
    "-sort_order",
    "name",
    "-name",
    "fixed_price",
    "-fixed_price",
    "item_count",
    "-item_count",
    "status",
    "-status",
]


class PackageListIn(PageIn):
    search: str | None = Field(None, max_length=200, description="Part of the name.", examples=["haircut"])
    name: str | None = Field(None, max_length=200, description="Part of the name.", examples=["manicure"])
    status: PackageStatus | None = Field(
        None,
        description="active, archived (not sold any more) or deleted (out of the catalog: only the ones somebody "
        "bought). Without it, active and archived.",
        examples=["active"],
    )
    sort: PackageSort = Field(
        "sort_order",
        description="Order (by order, then name); a leading '-' reverses it.",
        examples=["-fixed_price"],
    )


class PackageLineIn(In):
    service_id: UUID | None = Field(None, description="The service, by id.", json_schema_extra=A_SERVICE)
    service: Said | None = Field(
        None, description="The service, by name.", json_schema_extra={"name_of": "service_id", **A_PERFORMED_SERVICE_SAID},
        examples=[EX_SERVICE],
    )
    sessions: int = Field(
        1, ge=1, le=1000, description="Sessions of this service the voucher includes.", examples=[5]
    )

    @model_validator(mode="after")
    def _said(self):
        _named(self.service_id, self.service, SAY_WHICH_SERVICE)
        return self


class PackageIn(In):
    name: Name = Field(
        description="The voucher's name («Bono 5 cortes»); unique among the live ones.", examples=["5 haircuts"]
    )
    description: LongText = Field(
        "", description="Free description.", examples=["Five haircuts and blow-dries, to use within six months."]
    )
    discount_type: DiscountType = Field(
        "percentage", description="percentage or fixed (an amount off).", examples=["percentage"]
    )
    discount_percent_bp: int = Field(
        0,
        ge=0,
        le=10000,
        description="Percent off in basis points (1050 = 10.50 %), for a percentage discount.",
        examples=[1000],
    )
    discount_amount: Cents = Field(
        0, description="Amount off in cents (minor units of the business's currency), for a fixed discount.",
        examples=[500],
    )
    fixed_price: Cents | None = Field(
        None,
        description="Closed price in cents (minor units of the business's currency); none = the sum of its lines minus the discount.",
        examples=[11000],
    )
    validity_days: int | None = Field(
        None,
        ge=1,
        le=36600,
        description="Days it can be spent from the purchase; none = never expires.",
        examples=[180],
    )
    max_uses: int | None = Field(
        None,
        ge=1,
        le=100000,
        description="Sessions it grants in all; none = unlimited.",
        examples=[5],
    )
    is_active: bool = Field(True, description="Whether it is sold.")
    is_featured: bool = Field(False, description="Whether it is highlighted.")
    sort_order: Order = Field(0, description="Order in the lists (lowest first).")
    items: list[PackageLineIn] = Field(
        min_length=1,
        max_length=MAX_LINES,
        title=gettext_noop("Services included"),
        description="Its lines: the services it covers, each once.",
        examples=[[{"service": EX_SERVICE, "sessions": 5}]],
    )

    @field_validator("items")
    @classmethod
    def _each_service_once(cls, items: list[PackageLineIn]) -> list[PackageLineIn]:
        keys = [item.service_id or (item.service or "").lower() for item in items]
        if len(set(keys)) != len(keys):
            raise ValueError(str(SERVICE_REPEATED))
        return items


class PackagePatchIn(PackageRefIn):
    """Only the fields sent change; ``null`` removes the closed price, the validity or the uses limit.
    The lines are never changed: delete the package and create a new one."""

    name: Name | None = Field(None, description="New name.", examples=["5 haircuts (spring offer)"])
    description: LongText | None = Field(None, description="New description.")
    discount_type: DiscountType | None = Field(None, description="New discount type.", examples=["fixed"])
    discount_percent_bp: int | None = Field(
        None, ge=0, le=10000, description="New percent off, in basis points."
    )
    discount_amount: Cents | None = Field(
        None, description="New amount off, in cents (minor units of the business's currency).", examples=[1000]
    )
    fixed_price: Cents | None = Field(
        None, description="New closed price in cents (minor units of the business's currency); null removes it.",
        examples=[None],
    )
    validity_days: int | None = Field(
        None, ge=1, le=36600, description="New validity in days; null = never expires.", examples=[365]
    )
    max_uses: int | None = Field(
        None, ge=1, le=100000, description="New uses; null = unlimited."
    )
    is_active: bool | None = Field(
        None, description="Sell it (true) or stop selling it (false)."
    )
    is_featured: bool | None = Field(None, description="Whether it is highlighted.")
    sort_order: Order | None = Field(None, description="New order.")


class PackageItemOut(Schema):
    id: UUID = Field(description="The line's id.")
    service_id: UUID = Field(description="The id of the service it covers.")
    service_name: str = Field(description="The name of the service it covers.")
    service_price: int = Field(
        description="That service's price now, in cents (minor units of the business's currency).",
        json_schema_extra={"money": True},
    )
    sessions: int = Field(description="Sessions of that service the voucher includes.")
    sort_order: int = Field(description="Order of the line in the voucher (lowest first).")


class PackageOut(Schema):
    id: UUID = Field(description="The voucher's id.")
    name: str = Field(description="The voucher's name.")
    description: str = Field(description="Free description; empty for none.")
    discount_type: DiscountType = Field(description="percentage or fixed (an amount off).")
    discount_percent_bp: int = Field(description="Percent off in basis points (1050 = 10.50 %); 0 for none.")
    discount_amount: int = Field(
        description="Amount off in cents (minor units of the business's currency); 0 for none.",
        json_schema_extra={"money": True},
    )
    discount: str = Field(description="Its discount as the list shows it («10%», «€5.00»); empty for none.")
    fixed_price: int | None = Field(
        description="Closed price in cents (minor units of the business's currency); null = the sum of its lines minus "
        "the discount.",
        json_schema_extra={"money": True},
    )
    validity_days: int | None = Field(description="Days it can be spent from each purchase; null = never expires.")
    max_uses: int | None = Field(description="Sessions it grants in all; null = unlimited.")
    is_active: bool = Field(description="Whether it is sold.")
    is_featured: bool = Field(description="Whether it is highlighted.")
    sort_order: int = Field(description="Order in the lists (lowest first).")
    status: PackageStatus = Field(
        description="active (sold), archived (not sold any more) or deleted (out of the catalog)."
    )
    item_count: int = Field(description="How many lines it has.")
    items: list[PackageItemOut] = Field(description="Its lines: the services it covers, each once.")
    grant_count: int = Field(
        description="How many times it was sold (voided included)."
    )
    created_at: datetime = Field(description="When it was created (ISO 8601, with its time zone).")
    updated_at: datetime = Field(description="When it last changed (ISO 8601, with its time zone).")


PackagePage = Page[PackageOut]
