"""A card (CUSTOMER-F01, F12) or a note (CUSTOMER-F05) asked for twice by the same attempt: the answer of the first was lost
on its way and «Save» or «Add» sends it again with its key. One card, one note; the retry gets the one the first made."""

import pytest
from live.errors import Conflict

from apps.customer import events
from apps.customer.models import Activity, Customer
from apps.customer.schemas.activity import NoteIn
from apps.customer.schemas.cards import CustomerCreateIn
from apps.customer.schemas.erasing import EraseIn
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, outbox, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("in_business_a")]
KEY = "customer-0190c5a0-0001"
NOTE_KEY = "note-0190c5a0-0002"


def create(**more):
    return run("customer.customer.create", CustomerCreateIn(**{"name": "Ana", "phone": "600111222", **more}))


def note(card, content="Prefers mornings", key: str | None = NOTE_KEY):
    return run("customer.note.add", NoteIn(customer_id=card.id, content=content, attempt_key=key))


def notes() -> int:
    return Activity.objects.filter(kind=Activity.Kind.NOTE_ADDED).count()


def test_the_same_attempt_sent_again_gets_the_card_it_made():
    first, again = sent_twice("customer.customer.create", create, KEY)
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


def test_a_note_sent_again_by_the_same_attempt_gets_the_note_it_added():
    ana = create()
    first, again = sent_twice("customer.note.add", lambda attempt_key: note(ana, key=attempt_key), NOTE_KEY)
    assert (again.id, again.text) == (first.id, "Prefers mornings")
    assert notes() == 1
    assert [name for name, _ in outbox()] == [events.CUSTOMER_CREATED, events.NOTE_ADDED]


def test_two_attempts_with_the_same_note_are_two_notes():
    ana = create()
    note(ana)
    note(ana, key=f"{NOTE_KEY}-other")
    note(ana, key=None)
    note(ana, key=None)
    assert notes() == 4


def test_its_key_with_another_note_is_refused_saying_that_the_note_is_already_there():
    ana = create()
    note(ana)
    with pytest.raises(Conflict) as refused:
        note(ana, "Prefers afternoons")
    assert refused.value.code == "customer.attempt_key_reused"
    assert refused.value.message == (
        "Your note was already added, as it was before your latest changes: it is in the activity. Adding a note again "
        "adds another one."
    )
    assert notes() == 1
