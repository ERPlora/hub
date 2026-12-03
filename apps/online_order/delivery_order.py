"""Ordering ahead for delivery: the zone of the customer's postal code, its minimum and its charge.

The minimum is of the dishes at the menu's prices, without the charge, and the charge is the one the customer saw when
sending: changing or deleting the zone afterwards changes neither.
"""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict

from apps.online_order.models import OrderLine
from apps.online_order.queries.ordering_ahead import delivery_zone
from apps.online_order.schemas import DeliveryIn
from base.business import money_text
from base.operations import business_currency

NO_DELIVERY_ZONE = _("We do not deliver to that postal code.")
BELOW_MINIMUM = _("The minimum delivery order in your area is %(amount)s: add something else.")
NOT_ACCEPTABLE = _("A delivery order cannot be accepted here yet: reject it, or call the customer.")


def delivery_terms(ctx: OperationContext, details: DeliveryIn, lines: list[OrderLine]) -> dict:
    """What an order for delivery to ``details`` keeps: where it goes and its zone's charge. Refused when no zone
    delivers to its postal code, or when ``lines`` do not reach the zone's minimum."""
    zone = delivery_zone(details.postal_code)
    if zone is None:
        message = str(NO_DELIVERY_ZONE)
        raise Conflict(message, code="online_order.no_delivery_zone", fields={"delivery.postal_code": message})
    if sum(line.unit_price * line.quantity for line in lines) < zone.min_order:
        amount = money_text(zone.min_order, business_currency(ctx.scope))
        raise Conflict(str(BELOW_MINIMUM) % {"amount": amount}, code="online_order.below_minimum")
    return {"address": details.address, "postal_code": details.postal_code, "delivery_fee": zone.delivery_fee}


def not_acceptable() -> Conflict:
    return Conflict(str(NOT_ACCEPTABLE), code="online_order.delivery_not_acceptable")
