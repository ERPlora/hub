"""What a service costs and lasts as the customer is told it, on the public booking page and in her booking: the price
and the length it is booked with (``appointment.queries.booking``), with how it is priced so «From €65.00» never reads
as a fixed €65.00.

A business that hides its prices hides both: not even «Free» is shown.
"""

from uuid import UUID

from ninja import Field, Schema

from apps.appointment.models.appointments import AppointmentService
from apps.appointment.queries.booking import booked_minutes, booked_price
from apps.service.models.catalog import Assignment, Service
from apps.service.models.settings import ServiceSettings
from apps.service.schemas.catalog import PricingType
from apps.staff.models import Member


class ServicePriceOut(Schema):
    price: int | None = Field(
        description="In cents; empty when the business does not show prices.", json_schema_extra={"money": True}
    )
    pricing_type: PricingType | None = Field(
        description="How it is priced: fixed, hourly, from (a minimum), variable or free; empty when the business "
        "does not show prices.",
        json_schema_extra={"choices_of": "service.pricing_type"},
    )


class ServiceTermsOut(ServicePriceOut):
    duration_minutes: int | None = Field(description="Empty when the business does not show durations.")


class ProfessionalTermsOut(ServiceTermsOut):
    """Who may do a service, with what it costs and lasts with them."""

    id: UUID
    name: str


class BookedServiceOut(ServicePriceOut):
    """A service of a booking, at the price it was booked at."""

    name: str


def _price(amount: int, pricing_type: str, show_prices: bool) -> dict:
    if not show_prices:
        return {"price": None, "pricing_type": None}
    return {"price": amount, "pricing_type": pricing_type}


def _terms(amount: int, pricing_type: str, minutes: int, shown: ServiceSettings) -> dict:
    return {
        **_price(amount, pricing_type, shown.show_prices),
        "duration_minutes": minutes if shown.show_duration else None,
    }


def shown_terms(
    service: Service, people: list[tuple[Member, Assignment | None]], shown: ServiceSettings
) -> dict:
    """``service`` with no preference and with each of ``people``, who do it. With no preference it may be any of them:
    a price that depends on who does it is told from the lowest, and a length they do not share is the service's."""
    pricing, minutes_of = service.pricing_type, [booked_minutes(service, own) for _, own in people]
    prices = [booked_price(service, own) for _, own in people] or [booked_price(service, None)]
    same_price, same_length = len(set(prices)) == 1, len(set(minutes_of)) == 1
    return {
        **_terms(
            min(prices),
            pricing if same_price else Service.PricingType.FROM,
            minutes_of[0] if same_length else service.duration_minutes,
            shown,
        ),
        "professionals": [
            {
                "id": member.id,
                "name": member.full_name,
                **_terms(booked_price(service, own), pricing, booked_minutes(service, own), shown),
            }
            for member, own in people
        ],
    }


def booked_line(line: AppointmentService, show_prices: bool) -> dict:
    """``line`` at its booked price, priced as its service is today; one made free since is still charged that price."""
    pricing = line.service.pricing_type
    if pricing == Service.PricingType.FREE and line.price:
        pricing = Service.PricingType.FIXED
    return {"name": line.name, **_price(line.price, pricing, show_prices)}
