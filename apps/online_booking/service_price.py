"""What a service costs and lasts as the customer is told it, on the public booking page and in her booking: the price
and the length it is booked with (``appointment.queries.booking``), with how it is priced so «From €65.00» never reads
as a fixed €65.00, and as she pays it (``base.consumer_prices``): with its VAT when the business's prices do not carry it.

A business that hides its prices hides both: not even «Free» is shown.
"""

from collections.abc import Callable
from uuid import UUID

from ninja import Field, Schema

from apps.appointment.models.appointments import AppointmentService
from apps.appointment.queries.booking import booked_minutes, booked_price, unchosen_terms
from apps.service.models.catalog import Assignment, Service
from apps.service.models.settings import ServiceSettings
from apps.service.schemas.catalog import PricingType
from apps.staff.models import Member
from base.consumer_prices import Pricer


class ServicePriceOut(Schema):
    price: int | None = Field(
        description="What the customer pays, in cents of the business's currency, tax included; empty when the "
        "business does not show prices.",
        json_schema_extra={"money": True},
        examples=[3500],
    )
    pricing_type: PricingType | None = Field(
        description="How it is priced: fixed, hourly, from (a minimum), variable or free; empty when the business "
        "does not show prices.",
        json_schema_extra={"choices_of": "service.pricing_type"},
        examples=["fixed"],
    )


class ServiceTermsOut(ServicePriceOut):
    duration_minutes: int | None = Field(
        description="How long it lasts, in minutes; empty when the business does not show durations.", examples=[45]
    )


class ProfessionalTermsOut(ServiceTermsOut):
    """Who may do a service, with what it costs and lasts with them."""

    id: UUID = Field(description="The professional's id in Staff.")
    name: str = Field(description="The professional's name.", examples=["Ana López"])


class BookedServiceOut(ServicePriceOut):
    """A service of a booking, at the price it was booked at."""

    name: str = Field(description="The service's name when it was booked.", examples=["Cut and blow-dry"])


def _paid(service: Service, priced: Pricer) -> Callable[[int], int]:
    """What the customer pays for an amount charged for ``service``."""
    category = service.tax_category.key if service.tax_category_id else None
    return lambda amount: priced(amount, category)


def _price(amount: int, pricing_type: str, show_prices: bool, paid: Callable[[int], int]) -> dict:
    if not show_prices:
        return {"price": None, "pricing_type": None}
    return {"price": paid(amount), "pricing_type": pricing_type}


def _terms(
    amount: int, pricing_type: str, minutes: int, shown: ServiceSettings, paid: Callable[[int], int]
) -> dict:
    return {
        **_price(amount, pricing_type, shown.show_prices, paid),
        "duration_minutes": minutes if shown.show_duration else None,
    }


def shown_terms(
    service: Service, people: list[tuple[Member, Assignment | None]], shown: ServiceSettings, priced: Pricer
) -> dict:
    """``service`` with no preference (``unchosen_terms``: it may be any of them) and with each of ``people``, who do
    it."""
    paid = _paid(service, priced)
    pricing = service.pricing_type
    return {
        **_terms(*unchosen_terms(service, people), shown, paid),
        "professionals": [
            {
                "id": member.id,
                "name": member.full_name,
                **_terms(booked_price(service, own), pricing, booked_minutes(service, own), shown, paid),
            }
            for member, own in people
        ],
    }


def booked_line(line: AppointmentService, show_prices: bool, priced: Pricer) -> dict:
    """``line`` at its booked price, priced as its service is today; one made free since is still charged that price."""
    pricing = line.service.pricing_type
    if pricing == Service.PricingType.FREE and line.price:
        pricing = Service.PricingType.FIXED
    return {"name": line.name, **_price(line.price, pricing, show_prices, _paid(line.service, priced))}
