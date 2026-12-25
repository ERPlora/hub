"""A card asked for twice by the same attempt (CUSTOMER-F01, F12): the answer of the first was lost on its way and «Save»
sends it again with its key. One card; the retry gets the one the first made."""

import pytest
from live.errors import Conflict

from apps.customer import events
from apps.customer.models import Customer
from apps.customer.schemas.cards import CustomerCreateIn
from apps.customer.schemas.erasing import EraseIn

from .conftest import HUB_DB, outbox, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("in_business_a")]
KEY = "customer-0190c5a0-0001"


def create(**more):
    return run("customer.customer.create", CustomerCreateIn(**{"name": "Ana", "phone": "600111222", **more}))


def test_the_same_attempt_sent_again_gets_the_card_it_made():
    first, again = create(attempt_key=KEY), create(attempt_key=KEY)
    assert (again.id, again.phone) == (first.id, "+34600111222")
    assert Customer.objects.count() == 1
    assert [name for name, _ in outbox()] == [events.CUSTOMER_CREATED]


def test_two_attempts_with_the_same_content_are_two_cards():
    create(attempt_key=KEY)
    create(attempt_key=f"{KEY}-other")
    create()
    create()
    assert Customer.objects.count() == 4


def test_its_key_with_other_content_is_refused_naming_the_card_already_made():
    create(attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create(attempt_key=KEY, email="ana@example.com")
    assert refused.value.code == "customer.attempt_key_reused"
    assert "Ana" in refused.value.message
    assert Customer.objects.count() == 1


def test_erasing_the_person_leaves_nothing_of_what_the_attempt_sent():
    made = create(attempt_key=KEY)
    run("customer.customer.erase", EraseIn(id=made.id, reason="Asked for it"))
    card = Customer.objects.get(pk=made.id)
    assert (card.attempt_key, card.attempt_digest) == (None, "")
