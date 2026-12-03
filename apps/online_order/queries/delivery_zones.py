"""The delivery zones, which whoever changes the settings reads: each one with its postal codes, its minimum and its
fee."""

from django.db.models.functions import Lower
from live.context import OperationContext
from live.operations import operation

from apps.online_order.models import DeliveryZone
from apps.online_order.schemas import DeliveryZoneListIn, DeliveryZonePage


def zone_row(zone: DeliveryZone) -> dict:
    return {
        "id": zone.id,
        "name": zone.name,
        "postal_codes": sorted(code.postal_code for code in zone.postal_codes.all()),
        "minimum_order": zone.minimum_order,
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
    zones = DeliveryZone.objects.order_by(Lower("name"), "id")
    page = zones.prefetch_related("postal_codes")[params.offset : params.offset + params.limit]
    return {
        "rows": [zone_row(zone) for zone in page],
        "total": zones.count(),
        "limit": params.limit,
        "offset": params.offset,
    }
