"""Creating, changing and deleting the delivery zones. A postal code is in one zone at most: the database's unique
postal code refuses it, also when another zone took it a moment ago, and the refusal names the zone that has it."""

from django.db import IntegrityError
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import atomic, operation
from live.outbox import record_event

from apps.online_order import events
from apps.online_order.models import DeliveryPostalCode, DeliveryZone
from apps.online_order.queries.delivery_zones import zone_not_found, zone_row
from apps.online_order.schemas.delivery_zones import (
    DeliveryZoneDeletedOut,
    DeliveryZoneIn,
    DeliveryZoneOut,
    DeliveryZonePatchIn,
    DeliveryZoneRefIn,
)

POSTAL_CODE_TAKEN = _("Postal code %(postal_code)s is already in the %(zone)s zone.")


def _zone(zone_id) -> DeliveryZone:
    zone = DeliveryZone.objects.select_for_update().filter(pk=zone_id).first()
    if zone is None:
        raise zone_not_found()
    return zone


def _set_postal_codes(zone: DeliveryZone, codes: list[str]) -> None:
    """``zone``'s postal codes become ``codes``; one that another zone has refuses the whole write."""
    try:
        with atomic():
            DeliveryPostalCode.objects.filter(zone=zone).exclude(postal_code__in=codes).delete()
            kept = set(zone.postal_codes.values_list("postal_code", flat=True))
            DeliveryPostalCode.objects.bulk_create(
                DeliveryPostalCode(zone=zone, postal_code=code) for code in codes if code not in kept
            )
    except IntegrityError:
        taken = DeliveryPostalCode.objects.filter(postal_code__in=codes).exclude(zone=zone).select_related("zone")
        holder = taken.order_by("postal_code").first()
        if holder is None:
            raise
        message = str(POSTAL_CODE_TAKEN % {"postal_code": holder.postal_code, "zone": holder.zone.name})
        raise Conflict(message, code="online_order.postal_code_taken", fields={"postal_codes": message}) from None


def _row(zone: DeliveryZone) -> dict:
    return zone_row(DeliveryZone.objects.prefetch_related("postal_codes").get(pk=zone.pk))


@operation(
    "online_order.delivery_zone.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.manage_settings",
    input=DeliveryZoneIn,
    output=DeliveryZoneOut,
    expose_api=True,
    ai={
        "description": "Adds a delivery zone: its name, the postal codes it delivers to (each one in one zone at "
        "most), what the dishes must add up to (0, no minimum) and what delivering costs (0, free).",
        "risk": "normal",
        "asks": {
            "en": (
                "add a delivery zone Centre for the postal codes 28001 and 28002, delivery 2.50 €",
                "we now deliver to 28045 too, with a 20 € minimum",
            ),
            "es": (
                "crea la zona de reparto Centro con los códigos postales 28001 y 28002 y envío de 2,50 €",
                "ahora también llevamos a domicilio al 28045, con un mínimo de 20 €",
            ),
        },
    },
)
def create_delivery_zone(ctx: OperationContext, data: DeliveryZoneIn) -> dict:
    """Adds a delivery zone: its name, the postal codes it delivers to, its minimum order and its delivery charge. A
    postal code is in one zone at most; the minimum (0, none) is what the dishes must add up to, and the charge (0,
    free) is what delivering costs."""
    zone = DeliveryZone.objects.create(
        name=data.name, min_order=data.min_order, delivery_fee=data.delivery_fee
    )
    _set_postal_codes(zone, data.postal_codes)
    record_event(ctx, events.DELIVERY_ZONE_CREATED, {"id": str(zone.id)})
    return _row(zone)


@operation(
    "online_order.delivery_zone.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.manage_settings",
    input=DeliveryZonePatchIn,
    output=DeliveryZoneOut,
    expose_api=True,
    ai={
        "description": "Changes a delivery zone (find it with online_order.delivery_zone.list): its name, its postal "
        "codes (all of them, replacing its current list), its minimum order or its delivery charge. Only what is sent "
        "changes; orders already waiting keep the delivery charge they were sent with.",
        "risk": "normal",
        "asks": {
            "en": ("raise the delivery charge of the Centre zone to 3 €", "add the postal code 28012 to the Centre zone"),
            "es": ("sube el envío de la zona Centro a 3 €", "añade el código postal 28012 a la zona Centro"),
        },
    },
)
def update_delivery_zone(ctx: OperationContext, data: DeliveryZonePatchIn) -> dict:
    """Changes a delivery zone: its name, its postal codes, its minimum order or its delivery charge. Only what is
    sent changes, and the postal codes sent replace all the ones it has. Orders already waiting keep the delivery
    charge they were sent with."""
    zone = _zone(data.id)
    for field in ("name", "min_order", "delivery_fee"):
        value = getattr(data, field)
        if value is not None:
            setattr(zone, field, value)
    zone.save()
    if data.postal_codes is not None:
        _set_postal_codes(zone, data.postal_codes)
    record_event(ctx, events.DELIVERY_ZONE_UPDATED, {"id": str(zone.id)})
    return _row(zone)


@operation(
    "online_order.delivery_zone.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.manage_settings",
    input=DeliveryZoneRefIn,
    output=DeliveryZoneDeletedOut,
    expose_api=True,
    ai={
        "description": "Deletes a delivery zone (find it with online_order.delivery_zone.list): nobody can order "
        "delivery to its postal codes any more, which another zone may then take.",
        "risk": "normal",
        "asks": {
            "en": ("delete the Centre delivery zone", "we no longer deliver to the North zone"),
            "es": ("borra la zona de reparto Centro con sus códigos postales", "ya no llevamos a domicilio a la zona Norte"),
        },
    },
)
def delete_delivery_zone(ctx: OperationContext, data: DeliveryZoneRefIn) -> dict:
    """Deletes a delivery zone: nobody can order delivery to its postal codes any more, and another zone may then
    take them."""
    zone = _zone(data.id)
    zone.delete()
    record_event(ctx, events.DELIVERY_ZONE_DELETED, {"id": str(data.id)})
    return {"id": data.id}
