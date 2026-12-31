"""Ordering ahead for pickup or delivery: when the customer comes or gets it, and who they are, both answered by other
apps' operations.

The pickup or delivery time is today's, on the business's clock: later than now and within the hours of Schedules
(``schedule.business.is_open`` at that moment). The customer is the card Customers finds by their phone, the one with
their name when several share it, or a new card; Customers checks the phone. Accepted, the order opens its own check of
Sales in that card's name, for pickup or, with its delivery charge, for delivery.
"""

import datetime as dt
from dataclasses import replace
from uuid import UUID

from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload

from apps.customer.phone_cards import card_with_phone
from apps.online_order.models import Order, OrderLine
from apps.online_order.queries import HOURS_READS, customer_cards
from apps.online_order.delivery_order import add_delivery_line, refuse_without_address
from apps.online_order.sale_check import add_lines, send_round
from base.business import business_zone, time_text
from base.operations import call
from base.queries.catalog_images import business_language

#: What finding or creating the customer's card adds to the visitor's in Customers: its phone is a contact detail.
CUSTOMER_WRITES = frozenset({"customer.view", "customer.manage", "base.view_customer_contact"})
PICKUP_PAST = _("That time has already passed: pick a later one.")
#: The longest title of a check in Sales.
LABEL_LENGTH = 120
#: Why a time when the business is closed is refused, by what is ordered ahead.
CLOSED_AT = {
    "pickup": _("There is no pickup at that time: pick a time within today's opening hours."),
    "delivery": _("There is no delivery at that time: pick a time within today's opening hours."),
}
#: The title of an order ahead's check whose customer's card is gone, by what it is ordered for.
UNNAMED_TITLE = {
    Order.Channel.TAKEAWAY: _("Pickup · %(time)s"),
    Order.Channel.DELIVERY: _("Delivery · %(time)s"),
}


def _refuse(message, block: str, why: str) -> Conflict:
    return Conflict(str(message), code=f"online_order.{block}_{why}", fields={f"{block}.time": str(message)})


def pickup_moment(ctx: OperationContext, time: str, block: str = "pickup") -> dt.datetime:
    """Today at ``time`` (HH:MM) on the business's clock; refused when it has passed or the business is closed then, on
    the time of ``block`` (``pickup`` or ``delivery``)."""
    now = timezone.localtime(timezone.now(), business_zone())
    hour, minute = (int(part) for part in time.split(":"))
    moment = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if moment <= now:
        raise _refuse(PICKUP_PAST, block, "past")
    hours = replace(ctx, permissions=ctx.permissions | HOURS_READS)
    if not call(hours, "schedule.business.is_open", {"when": f"{moment:%Y-%m-%dT%H:%M}"}).is_open:
        raise _refuse(CLOSED_AT[block], block, "closed")
    return moment


def customer_card(ctx: OperationContext, name: str, phone: str, block: str = "pickup") -> UUID:
    """The id of the customer's card: the one with ``phone`` and ``name``, else the first with ``phone``, else new.
    Customers' refusal comes on the field of ``block`` (``pickup`` or ``delivery``)."""
    same = card_with_phone(ctx, phone, name)
    if same is not None:
        return same.id
    caller = replace(ctx, permissions=ctx.permissions | CUSTOMER_WRITES)
    try:
        return call(caller, "customer.customer.create", {"name": name, "phone": phone, "source": "website"}).id
    except InvalidPayload as refused:
        # Customers' reason, on the page's own field.
        fields = {f"{block}.{field}": reason for field, reason in (refused.fields or {}).items()}
        raise InvalidPayload(refused.message, code=refused.code, fields=fields) from refused


def ahead_check(ctx: OperationContext, order: Order, lines: list[OrderLine]):
    """Opens the check of ``order``, ordered ahead for pickup or delivery, in Sales, as an online order's and in its
    customer's name, with ``lines`` (and a delivery's charge) sent to the kitchen as the order is for; the check's id. A
    card Customers no longer has leaves the check without a customer."""
    delivery = order.channel == Order.Channel.DELIVERY
    if delivery:
        refuse_without_address(order)
    card = customer_cards(ctx, {order.customer_id}).get(order.customer_id)
    check_id = call(ctx, "sale.order.open", {"label": _title(ctx, order, card), "source": "online"}).id
    if card is not None:
        call(ctx, "customer.order.link", {"order_id": str(check_id), "customer_id": str(card.id)})
    add_lines(ctx, check_id, lines)
    if delivery:
        add_delivery_line(ctx, check_id, order, card.phone if card else "")
    send_round(ctx, check_id, order.channel)
    return check_id


def _title(ctx: OperationContext, order: Order, card) -> str:
    """«Ana García · 1:30 PM», or «Pickup · 1:30 PM» (or «Delivery · 1:30 PM») without the card, in the business's
    language whoever accepts, its hour too: the whole team reads the check, and the kitchen's ticket copies it."""
    language = business_language(ctx)
    time = time_text(timezone.localtime(order.pickup_at, business_zone()).time(), language=language)
    if card is not None:
        return f"{card.name} · {time}"[:LABEL_LENGTH]
    with translation.override(language):
        return str(UNNAMED_TITLE[order.channel]) % {"time": time}
