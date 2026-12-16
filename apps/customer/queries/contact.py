"""What a read of Customers looks into, by whether the caller sees the customers' email and phone (BASE-F119).

Whoever does not see them cannot find a card by them either: a search, or a card named by its phone or email, would
tell whose they are."""

from django.db.models import Q, QuerySet
from live.context import OperationContext

from base.sensitive import VIEW_CUSTOMER_CONTACT


def sees_contact(ctx: OperationContext) -> bool:
    return ctx.has(VIEW_CUSTOMER_CONTACT)


def masked_address(address: str) -> str:
    """``address`` as whoever does not see the customers' contact details reads it, as Google accounts mask it: its
    first letter and its domain («ana.lopez@gmail.com» → «a•••@gmail.com»)."""
    local, at, domain = address.partition("@")
    if not local and not at:
        return ""
    return f"{local[:1]}•••{at}{domain}"


def holds(ctx: OperationContext, term: str, through: str = "") -> Q:
    """The cards whose name, tax id or company holds ``term`` (already normalized), and their email or phone for
    whoever sees them; ``through`` a relation to a card («customer__»), the rows joined to such a card."""
    column = "search_text" if sees_contact(ctx) else "search_text_without_contact"
    return Q(**{f"{through}{column}__contains": term})


def searched(ctx: OperationContext, cards: QuerySet, term: str) -> QuerySet:
    return cards.filter(holds(ctx, term))
