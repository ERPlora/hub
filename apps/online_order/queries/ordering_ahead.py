"""The settings, and what the page without a table's code offers: ordering ahead for pickup, for delivery or both.

Delivery is off while the business has it turned off or has no delivery zone. On, the page gives each zone's postal
codes, minimum and charge (with its VAT when the business's prices do not carry it), never its name, and the send finds the zone by the postal code as the zones keep it.
"""

from django.db.models.functions import Lower
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.errors import Conflict

from apps.online_order.models import DeliveryPostalCode, DeliveryZone, Settings
from apps.online_order.models_delivery import DELIVERY_TAX
from base.business import business_zone
from base.consumer_prices import Pricer

PICKUP_OFF = _("This business is not taking pickup orders right now.")
DELIVERY_OFF = _("This business is not taking delivery orders right now.")


def current_settings() -> Settings:
    """The settings; the factory ones (unsaved) if they were never saved."""
    return Settings.objects.first() or Settings()


def refuse_while_pickup_off() -> None:
    """Ordering ahead for pickup is refused while the business has it turned off."""
    if not current_settings().pickup_orders:
        raise Conflict(str(PICKUP_OFF), code="online_order.pickup_off")


def refuse_while_delivery_off() -> None:
    """Ordering ahead for delivery is refused while the business has it turned off."""
    if not current_settings().delivery_orders:
        raise Conflict(str(DELIVERY_OFF), code="online_order.delivery_off")


def refuse_while_both_off() -> None:
    """The page without a table's code reads nothing while it offers neither pickup nor delivery."""
    settings = current_settings()
    if not settings.pickup_orders and not (settings.delivery_orders and DeliveryZone.objects.exists()):
        raise Conflict(str(PICKUP_OFF), code="online_order.pickup_off")


def ahead_offer(priced: Pricer) -> dict:
    """Whether pickup and delivery are off on the page without a table's code, and where it delivers, each charge at
    what the customer pays for it (``priced``)."""
    settings = current_settings()
    zones = _zones_offered(priced) if settings.delivery_orders else []
    return {"pickup_off": not settings.pickup_orders, "delivery_off": not zones, "delivery_zones": zones}


def _zones_offered(priced: Pricer) -> list[dict]:
    zones = DeliveryZone.objects.order_by(Lower("name"), "id").prefetch_related("postal_codes")
    return [
        {
            "postal_codes": [code.postal_code for code in zone.postal_codes.all()],
            "min_order": zone.min_order,
            "delivery_fee": priced(zone.delivery_fee, DELIVERY_TAX),
        }
        for zone in zones
    ]


def ahead_time(order) -> str | None:
    """When ``order`` is picked up or delivered, HH:MM on the business's clock; none for a table's."""
    return f"{timezone.localtime(order.pickup_at, business_zone()):%H:%M}" if order.pickup_at else None


def delivered_to(order) -> dict:
    """Where ``order`` goes and its delivery charge; none of them unless it is for delivery."""
    if order.channel != order.Channel.DELIVERY:
        return {"address": None, "postal_code": None, "delivery_fee": None}
    return {"address": order.address, "postal_code": order.postal_code, "delivery_fee": order.delivery_fee}


def delivery_zone(postal_code: str) -> DeliveryZone | None:
    """The zone that delivers to ``postal_code``, written as the zones keep it; none if no zone does."""
    found = DeliveryPostalCode.objects.select_related("zone").filter(postal_code=postal_code).first()
    return found.zone if found else None
