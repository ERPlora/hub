"""Ordering ahead for pickup: when the customer comes, and who they are, both answered by other apps' operations.

The pickup time is today's, on the business's clock: later than now and within the hours of Schedules
(``schedule.business.is_open`` at that moment). The customer is the card Customers finds by their phone, the one with
their name when several share it, or a new card; Customers checks the phone.
"""

import datetime as dt
from dataclasses import replace
from uuid import UUID

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload

from apps.online_order.queries import HOURS_READS
from base.business import business_zone
from base.operations import call

#: What finding or creating the customer's card adds to the visitor's in Customers: its phone is a contact detail.
CUSTOMER_WRITES = frozenset({"customer.view", "customer.manage", "base.view_customer_contact"})
PICKUP_PAST = _("That time has already passed: pick a later one.")
PICKUP_CLOSED = _("There is no pickup at that time: pick a time within today's opening hours.")


def _refuse(message, code: str) -> Conflict:
    return Conflict(str(message), code=code, fields={"pickup.time": str(message)})


def pickup_moment(ctx: OperationContext, time: str) -> dt.datetime:
    """Today at ``time`` (HH:MM) on the business's clock; refused when it has passed or the business is closed then."""
    now = timezone.localtime(timezone.now(), business_zone())
    hour, minute = (int(part) for part in time.split(":"))
    moment = now.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if moment <= now:
        raise _refuse(PICKUP_PAST, "online_order.pickup_past")
    hours = replace(ctx, permissions=ctx.permissions | HOURS_READS)
    if not call(hours, "schedule.business.is_open", {"when": f"{moment:%Y-%m-%dT%H:%M}"}).is_open:
        raise _refuse(PICKUP_CLOSED, "online_order.pickup_closed")
    return moment


def customer_card(ctx: OperationContext, name: str, phone: str) -> UUID:
    """The id of the customer's card: the one with ``phone`` and ``name``, else the first with ``phone``, else new."""
    caller = replace(ctx, permissions=ctx.permissions | CUSTOMER_WRITES)
    cards = call(caller, "customer.customer.by_phone", {"phone": phone}).rows
    wanted = name.casefold()
    same = next((card for card in cards if card.name.casefold() == wanted), cards[0] if cards else None)
    if same is not None:
        return same.id
    try:
        return call(caller, "customer.customer.create", {"name": name, "phone": phone, "source": "website"}).id
    except InvalidPayload as refused:
        # Customers' reason, on the page's own field.
        fields = {f"pickup.{field}": reason for field, reason in (refused.fields or {}).items()}
        raise InvalidPayload(refused.message, code=refused.code, fields=fields) from refused
