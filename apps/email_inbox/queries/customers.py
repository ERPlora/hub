"""The customer card an email address belongs to (EMAIL_INBOX-F08): the one live card with that address, compared
without minding capitals; with none, or with two that share it, none."""

from uuid import UUID

from apps.customer.models import Customer


def only_card_of(address: str) -> UUID | None:
    """The one live card with ``address``; ``None`` when there is none or several."""
    address = address.strip()
    if not address:
        return None
    ids = list(Customer.objects.live().filter(email__iexact=address).values_list("id", flat=True)[:2])
    return ids[0] if len(ids) == 1 else None
