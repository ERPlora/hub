"""The one live customer card of an email address (``queries.customers``): compared without minding capitals; none when
there is none, or when two live cards share the address."""

from apps.customer.models import Customer
from apps.email_inbox.queries import customers

from .conftest import HUB_DB, run

pytestmark = HUB_DB


def card(name: str, email: str) -> Customer:
    return Customer.objects.get(pk=run("customer.customer.create", {"name": name, "email": email}).id)


def test_the_one_live_card_of_an_address_whatever_its_capitals():
    ana = card("Ana López", "Ana@Cliente.example")

    assert customers.only_card_of("ana@cliente.EXAMPLE") == ana.id


def test_no_card_for_an_address_nobody_has_nor_for_no_address():
    card("Ana López", "ana@cliente.example")

    assert customers.only_card_of("luis@cliente.example") is None
    assert customers.only_card_of("") is None


def test_two_live_cards_with_the_same_address_join_none():
    card("Ana López", "ana@cliente.example")
    card("Ana L.", "ANA@cliente.example")

    assert customers.only_card_of("ana@cliente.example") is None


def test_a_deleted_card_does_not_count():
    gone = card("Ana López", "ana@cliente.example")
    ana = card("Ana L.", "ana@cliente.example")
    run("customer.customer.delete", {"id": str(gone.id)})

    assert customers.only_card_of("ana@cliente.example") == ana.id
