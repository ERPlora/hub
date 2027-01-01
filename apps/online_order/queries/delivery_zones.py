"""The delivery zones, which whoever changes the settings reads: each one with its postal codes, its minimum and its
fee."""

from django.db.models.functions import Lower
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.online_order.models import DeliveryZone
from apps.online_order.schemas.delivery_zones import (
    DeliveryZoneListIn,
    DeliveryZoneOut,
    DeliveryZonePage,
    DeliveryZoneRefIn,
)

ZONE_NOT_FOUND = _("This delivery zone does not exist.")


def zone_not_found() -> NotFound:
    return NotFound(str(ZONE_NOT_FOUND), code="online_order.delivery_zone_not_found")


def zone_row(zone: DeliveryZone) -> dict:
    return {
        "id": zone.id,
        "name": zone.name,
        "postal_codes": [code.postal_code for code in zone.postal_codes.all()],
        "min_order": zone.min_order,
        "delivery_fee": zone.delivery_fee,
    }


@operation(
    "online_order.delivery_zone.list",
    kind="query",
    permission="online_order.manage_settings",
    input=DeliveryZoneListIn,
    output=DeliveryZonePage,
    expose_api=True,
    ai={
        "description": "Lists the delivery zones, by name: the postal codes each one delivers to, what the dishes must "
        "add up to and what delivering there costs. A page at a time.",
        "asks": {
            "en": ("which postal codes do we deliver to?", "how much is delivery to the Centre zone?"),
            "es": ("¿a qué códigos postales llevamos a domicilio?", "¿cuánto cuesta el envío a la zona Centro?"),
        },
    },
)
def list_delivery_zones(ctx: OperationContext, params: DeliveryZoneListIn) -> dict:
    """Lists the delivery zones by name: the postal codes of each one, its minimum order and its delivery charge."""
    zones = DeliveryZone.objects.order_by(Lower("name"), "id")
    page = zones.prefetch_related("postal_codes")[params.offset : params.offset + params.limit]
    return {
        "rows": [zone_row(zone) for zone in page],
        "total": zones.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "online_order.delivery_zone.get",
    kind="query",
    permission="online_order.manage_settings",
    input=DeliveryZoneRefIn,
    output=DeliveryZoneOut,
    # What names a zone on the assistant's card; the list is what answers a person.
    ai=INTERNAL,
)
def get_delivery_zone(ctx: OperationContext, data: DeliveryZoneRefIn) -> dict:
    zone = DeliveryZone.objects.prefetch_related("postal_codes").filter(pk=data.id).first()
    if zone is None:
        raise zone_not_found()
    return zone_row(zone)
