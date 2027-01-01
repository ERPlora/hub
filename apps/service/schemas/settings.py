"""Schemas of the service settings: the defaults a new service takes and what the booking page shows."""

from datetime import datetime
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict

from apps.service.schemas.fields import Buffer, Code, In, Minutes
from apps.tax.schemas.references import A_TAX_CATEGORY


class SettingsIn(In):
    """Only the fields sent change."""

    default_duration: Minutes | None = Field(
        None, description="Duration a new service takes, in minutes.", examples=[30]
    )
    default_buffer_time: Buffer | None = Field(
        None, description="Buffer after each appointment that a new service takes, in minutes.", examples=[5]
    )
    default_tax_category_key: Code | None = Field(
        None,
        title=gettext_noop("Default tax category"),
        description="Key of the tax category a new service takes; null or empty removes it.",
        json_schema_extra=A_TAX_CATEGORY,
        examples=["service.generic"],
    )
    show_prices: bool | None = Field(
        None, description="Whether the public booking page shows prices.", examples=[True]
    )
    show_duration: bool | None = Field(
        None, description="Whether the public booking page shows durations."
    )
    allow_online_booking: bool | None = Field(
        None, description="Whether a new service may be booked online."
    )


class SettingsOut(Schema):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "default_duration": 30,
                    "default_buffer_time": 5,
                    "default_tax_category_id": "0196a0b1-2c3d-7e4f-8a5b-6c7d8e9f0a1b",
                    "default_tax_category_key": "service.generic",
                    "default_tax_category_name": "Service — generic",
                    "show_prices": True,
                    "show_duration": True,
                    "allow_online_booking": True,
                    "updated_at": "2026-10-01T09:15:00Z",
                }
            ]
        }
    )

    default_duration: int = Field(description="Duration a new service takes, in minutes.")
    default_buffer_time: int = Field(description="Buffer after each appointment that a new service takes, in minutes.")
    default_tax_category_id: UUID | None = Field(
        description="The id of the tax category (Taxes app) a new service takes; null = none."
    )
    default_tax_category_key: str | None = Field(
        description="The key of the tax category a new service takes, such as «service.generic»; null = none."
    )
    default_tax_category_name: str | None = Field(
        description="The name of the tax category a new service takes, as Taxes shows it; null = none."
    )
    show_prices: bool = Field(description="Whether the public booking page shows prices.")
    show_duration: bool = Field(description="Whether the public booking page shows durations.")
    allow_online_booking: bool = Field(description="Whether a new service may be booked online.")
    updated_at: datetime | None = Field(
        description="When the settings last changed (ISO 8601, with its time zone); null = never saved."
    )
