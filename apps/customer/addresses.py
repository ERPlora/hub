"""The address of a customer's card in one line, for the documents of the apps that print it."""

from apps.customer.models import Customer


def address_line(card: Customer) -> str:
    """``Street, 28001 Madrid``, without the country."""
    town = " ".join(part for part in (card.postal_code.strip(), card.city.strip()) if part)
    return ", ".join(part for part in (card.address.strip(), town) if part)
