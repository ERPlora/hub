"""Whom a booking is for (RESERVATION-F06): the live card with the phone typed, found by Customers' search by phone,
and the phone as Customers keeps it."""

from live.context import OperationContext
from live.errors import InvalidPayload

from apps.customer.phone_cards import PHONE_INVALID, card_with_phone
from apps.customer.queries.reads import business_country
from apps.customer.schemas.cards import PhoneMatch
from apps.reservation.schemas.fields import SAY_FOR_WHOM
from apps.reservation.schemas.reservations import GUEST_BOOKS
from base.phones import InvalidPhone, to_e164
from base.sensitive import VIEW_CUSTOMER_CONTACT

NO_GUEST = "reservation.no_guest"


def phone_names(data) -> bool:
    """Whether only the guest's phone says whom a staff booking is for: no card chosen nor name given."""
    named = data.guest_name or data.customer_id is not None or data.customer
    return not named and bool(data.guest_phone) and data.source not in GUEST_BOOKS


def card_of_phone(ctx: OperationContext, phone: str) -> PhoneMatch | None:
    """The card a staff booking that gives only the guest's phone is for, or ``None``: whoever does not see the
    customers' contact searches a customer only by her name (BASE-F119)."""
    return card_with_phone(ctx, phone, "") if ctx.has(VIEW_CUSTOMER_CONTACT) else None


def phone_guest(ctx: OperationContext, phone: str) -> PhoneMatch:
    """``card_of_phone``, refused when there is none: the staff are asked the guest's name, and no card is made."""
    card = card_of_phone(ctx, phone)
    if card is None:
        message = str(SAY_FOR_WHOM)
        raise InvalidPayload(message, code=NO_GUEST, fields={"guest_name": message})
    return card


def typed_phone(ctx: OperationContext, raw: str | None) -> str:
    """The phone the caller typed, as Customers keeps it: E.164, a number without prefix read in the business's
    country, one with a ``+`` kept in its own; empty stays empty. One that is not a valid number of its country is
    refused with Customers' reason on the phone field, before any other check (RESERVATION-F06)."""
    try:
        return to_e164(raw, business_country(ctx))
    except InvalidPhone:
        message = str(PHONE_INVALID)
        raise InvalidPayload(
            message, code="reservation.phone_invalid", fields={"guest_phone": message}
        ) from None
