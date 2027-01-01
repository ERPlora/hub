"""The card a phone and a name point at, for the apps that take both from a guest or from the staff."""

import unicodedata
from dataclasses import replace

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext

from apps.customer.queries.cards import customers_by_phone
from apps.customer.schemas.cards import ByPhoneIn, PhoneMatch
from base.sensitive import VIEW_CUSTOMER_CONTACT

#: Why a phone typed is refused, for the apps that keep one as Customers does.
PHONE_INVALID = _(
    "This is not a valid phone number of its country: check the digits or write it with its "
    "international prefix (+44…)."
)
#: Whoever names a card by its phone needs no right in Customers: the card is looked up for what they are doing.
SEEKING = frozenset({"customer.view", VIEW_CUSTOMER_CONTACT})


def _folded(text: str) -> str:
    plain = unicodedata.normalize("NFKD", text.casefold())
    return "".join(char for char in plain if not unicodedata.combining(char)).strip()


def card_with_phone(ctx: OperationContext, phone: str, name: str) -> PhoneMatch | None:
    """The live card with ``phone`` (among several, the one with ``name``, case and accents ignored; else the first
    by name), or ``None``."""
    seeker = replace(ctx, permissions=ctx.permissions | SEEKING)
    matches = customers_by_phone(seeker, ByPhoneIn(phone=phone)).rows
    wanted = _folded(name)
    return next((row for row in matches if _folded(row.name) == wanted), matches[0] if matches else None)
