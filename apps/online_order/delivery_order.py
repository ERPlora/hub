"""Ordering ahead for delivery: the zone of the customer's postal code, its minimum and its charge.

The minimum is of the dishes at the menu's prices, without the charge, and the charge is the one the customer saw when
sending: changing or deleting the zone afterwards changes neither. Accepted, the charge goes on the check as its own
line, with where it goes in its note for whoever delivers it.
"""

from dataclasses import replace

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from live.context import OperationContext
from live.errors import Conflict

from apps.online_order.models import Order
from apps.online_order.queries.ordering_ahead import delivery_zone
from apps.online_order.schemas import DeliveryIn
from base.business import money_text
from base.operations import business_currency, call
from base.phone_display import format_phone
from base.queries.catalog_images import business_language

NO_DELIVERY_ZONE = _("We do not deliver to that postal code.")
BELOW_MINIMUM = _("The minimum delivery order in your area is %(amount)s: add something else.")
NO_ADDRESS = _("This order no longer has a delivery address: reject it.")
#: The name of the check's line that charges the delivery.
DELIVERY_LINE = pgettext_lazy("check line", "Delivery")
#: Taxes' factory category of delivering food.
DELIVERY_TAX = "restaurant.delivery"
#: The longest note of a line in Sales.
NOTE_LENGTH = 255
#: The charge is the zone's, set in the settings and never typed: whoever accepts adds it without selling at an open
#: price themselves.
OPEN_PRICE = frozenset({"sale.sell_open_price"})


def delivery_terms(ctx: OperationContext, details: DeliveryIn, dishes: int) -> dict:
    """What an order for delivery to ``details`` keeps: where it goes and its zone's charge. Refused when no zone
    delivers to its postal code, or when its dishes, which come to ``dishes``, do not reach the zone's minimum."""
    zone = delivery_zone(details.postal_code)
    if zone is None:
        message = str(NO_DELIVERY_ZONE)
        raise Conflict(message, code="online_order.no_delivery_zone", fields={"delivery.postal_code": message})
    if dishes < zone.min_order:
        amount = money_text(zone.min_order, business_currency(ctx.scope))
        raise Conflict(str(BELOW_MINIMUM) % {"amount": amount}, code="online_order.below_minimum")
    return {"address": details.address, "postal_code": details.postal_code, "delivery_fee": zone.delivery_fee}


def refuse_without_address(order: Order) -> None:
    """Refused when there is nowhere to take ``order`` any more: its customer's personal data was erased."""
    if not order.address:
        raise Conflict(str(NO_ADDRESS), code="online_order.no_delivery_address")


def add_delivery_line(ctx: OperationContext, check_id, order: Order, phone: str) -> None:
    """The line of ``order``'s delivery charge on the check ``check_id``, named in the business's language, at the
    delivery tax category, with the address, the postal code and ``phone`` in its note: a service, which the kitchen
    never cooks."""
    with translation.override(business_language(ctx)):
        name = str(DELIVERY_LINE)
    note = " · ".join(part for part in (order.address, order.postal_code, format_phone(phone)) if part)
    line = {
        "order_id": str(check_id),
        "quantity": 1,
        "unit_price": order.delivery_fee,
        "tax_category_key": DELIVERY_TAX,
        "name": name,
        "notes": note[:NOTE_LENGTH],
        "is_service": True,
    }
    call(replace(ctx, permissions=ctx.permissions | OPEN_PRICE), "sale.order.add_open_line", line)
