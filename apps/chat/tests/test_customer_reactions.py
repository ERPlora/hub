"""The chat's reactions to Customers (CHAT-F16, CHAT-F17): a card made, corrected or brought back claims the
conversations of its email that have no card; a deleted card lets them go to another live card of the email; a merged
card hands them to the one that stays; an erased card erases them, with their messages and their files, and the block of
an email none of whose conversations is left; a file the store cannot delete fails the reaction, which the relay tries
again. Each changes nothing when repeated."""

import pytest
from django.core.files.storage import storages
from django.utils import timezone
from live.models import OutboxEvent
from live.operations import INTERNAL, get

from apps.chat import events as names
from apps.chat.events import REACTIONS, react
from apps.chat.models import Attachment, BlockedEmail, Conversation, Message
from apps.chat.schemas.conversations import ReactionOut
from apps.customer.models import Customer
from base.models.relay import EventDelivery
from base.schemas.customer_events import CardIn, ErasedIn, MergedIn
from base.tests.relay_pass import worker

from .conftest import (
    HUB_DB,
    A,
    blocked,
    conversation,
    ctx_for,
    events,
    photo_in_store,
    run,
    store_cannot_delete,
    system,
    written,
)

#: One pass of the outbox relay, as the worker runs it.
__all__ = ["worker"]

pytestmark = HUB_DB

ANA = "ana@cliente.example"


def card(name: str, email: str) -> Customer:
    return Customer.objects.get(pk=run("customer.customer.create", {"name": name, "email": email}).id)


def linked() -> dict:
    return dict(Conversation.objects.values_list("email", "customer_id"))


def test_each_event_of_customers_has_its_reaction():
    assert REACTIONS == {
        "customer.customer.created": "chat.conversation.claim_for_customer",
        "customer.customer.updated": "chat.conversation.claim_for_customer",
        "customer.customer.restored": "chat.conversation.claim_for_customer",
        "customer.customer.merged": "chat.conversation.move_customer",
        "customer.customer.deleted": "chat.conversation.release_customer",
        "customer.customer.erased": "chat.conversation.erase_for_customer",
    }


def test_the_reactions_are_the_system_s_alone():
    for name in set(REACTIONS.values()):
        op = get(name)
        assert (op.kind, op.permission, op.output, op.ai_spec()) == ("command", "chat.receive", ReactionOut, INTERNAL)
    assert get("chat.conversation.claim_for_customer").input is CardIn
    assert get("chat.conversation.release_customer").input is CardIn
    assert get("chat.conversation.move_customer").input is MergedIn
    assert get("chat.conversation.erase_for_customer").input is ErasedIn
    assert "chat.receive" not in ctx_for("hub_owner").permissions


def test_a_card_made_claims_the_conversations_of_its_email_without_a_card():
    first = conversation("Ana@Cliente.example")
    conversation(ANA)
    conversation("luis@cliente.example")
    ana = card("Ana López", ANA)
    [made] = events("customer.customer.created")

    assert react(A, "customer.customer.created", made).count == 2

    assert linked() == {"Ana@Cliente.example": ana.id, ANA: ana.id, "luis@cliente.example": None}
    assert {"id": str(first.id), "customer_id": str(ana.id)} in events(names.CUSTOMER_LINKED)


def test_a_card_corrected_to_the_email_claims_them_and_twice_changes_nothing():
    ana = card("Ana López", "ana@old.example")
    conversation(ANA)
    run("customer.customer.update", {"id": str(ana.id), "email": ANA})
    [corrected] = events("customer.customer.updated")

    assert [react(A, "customer.customer.updated", corrected).count for _ in range(2)] == [1, 0]
    assert linked() == {ANA: ana.id}


def test_a_card_whose_email_another_live_card_has_claims_nothing():
    ana = card("Ana López", ANA)
    card("Ana L.", ANA)
    conversation(ANA)

    assert system("chat.conversation.claim_for_customer", {"id": str(ana.id)}).count == 0
    assert linked() == {ANA: None}


def test_a_live_card_already_joined_is_kept():
    other = card("Ana (trabajo)", "ana@trabajo.example")
    conversation(ANA, customer=other)
    ana = card("Ana López", ANA)

    assert system("chat.conversation.claim_for_customer", {"id": str(ana.id)}).count == 0
    assert linked() == {ANA: other.id}


def test_a_deleted_card_lets_its_conversations_go_to_the_other_live_card_of_the_email():
    ana = card("Ana López", ANA)
    chat = conversation(ANA, customer=ana)
    other = card("Ana L.", ANA)
    run("customer.customer.delete", {"id": str(ana.id)})

    assert system("chat.conversation.release_customer", {"id": str(ana.id)}).count == 1

    assert linked() == {ANA: other.id}
    said = events(names.CUSTOMER_LINKED)
    assert {"id": str(chat.id), "customer_id": None} in said
    assert {"id": str(chat.id), "customer_id": str(other.id)} in said
    assert system("chat.conversation.release_customer", {"id": str(ana.id)}).count == 0


def test_a_card_back_from_the_separate_copy_claims_them_again():
    ana = card("Ana López", ANA)
    conversation(ANA, customer=ana)
    run("customer.customer.delete", {"id": str(ana.id)})
    [deleted] = events("customer.customer.deleted")
    react(A, "customer.customer.deleted", deleted)
    assert linked() == {ANA: None}

    Customer.objects.filter(pk=ana.pk).update(deleted_at=None)  # as the recovery from a separate copy brings it back
    assert react(A, "customer.customer.restored", {"id": str(ana.id)}).count == 1
    assert linked() == {ANA: ana.id}


def test_a_merged_card_hands_its_conversations_to_the_one_that_stays():
    stays = card("Ana López", ANA)
    absorbed = card("Ana L.", "ana.l@cliente.example")
    chat = conversation("ana.l@cliente.example", customer=absorbed)
    run("customer.customer.merge", {"id": str(stays.id), "absorbed_id": str(absorbed.id)})
    [merged] = events("customer.customer.merged")

    assert [react(A, "customer.customer.merged", merged).count for _ in range(2)] == [1, 0]
    assert linked() == {"ana.l@cliente.example": stays.id}
    assert events(names.CUSTOMER_LINKED) == [{"id": str(chat.id), "customer_id": str(stays.id)}]


@pytest.mark.usefixtures("hub_files")
def test_an_erased_card_erases_its_conversations_with_their_messages_and_files():
    ana = card("Ana López", ANA)
    gone = conversation(ANA, customer=ana)
    path = photo_in_store(gone)
    kept = conversation("luis@cliente.example")
    written(kept, "Hola")

    assert system("chat.conversation.erase_for_customer", {"id": str(ana.id)}).count == 1
    assert storages["hub_files"].exists(path) is False
    assert system("chat.conversation.erase_for_customer", {"id": str(ana.id)}).count == 0

    assert list(Conversation.objects.values_list("id", flat=True)) == [kept.id]
    assert list(Message.objects.values_list("conversation_id", flat=True)) == [kept.id]
    assert not Attachment.objects.exists()
    assert events(names.CONVERSATION_ERASED) == [{"id": str(gone.id)}]


def erased(ana: Customer) -> dict:
    """The card's data erased in Customers, and the notice it leaves for the chat."""
    run("customer.customer.erase", {"id": str(ana.id), "reason": "GDPR request"})
    [notice] = events("customer.customer.erased")
    return notice


def test_an_erased_card_takes_the_block_of_its_email_with_its_conversations():
    ana = card("Ana López", ANA)
    blocked(conversation("Ana@Cliente.example", customer=ana))

    assert react(A, "customer.customer.erased", erased(ana)).count == 1

    assert not BlockedEmail.objects.exists()


def test_the_block_of_an_email_with_another_conversation_left_stays():
    ana = card("Ana López", ANA)
    blocked(conversation(ANA, customer=ana))
    kept = conversation("Ana@Cliente.example")

    assert react(A, "customer.customer.erased", erased(ana)).count == 1

    assert list(Conversation.objects.values_list("id", flat=True)) == [kept.id]
    assert list(BlockedEmail.objects.values_list("email", flat=True)) == [ANA]


def test_another_apps_event_has_no_reaction():
    assert react(A, "customer.customer.tagged", {"id": "x"}) is None


def delivery_of_erased() -> tuple[str, int]:
    """``(status, attempts)`` of the delivery to the chat of the notice that a card's data were erased."""
    [event] = OutboxEvent.objects.filter(name="customer.customer.erased")
    delivery = EventDelivery.objects.get(event_id=event.id, app_label="chat")
    return delivery.status, delivery.attempts


@pytest.mark.usefixtures("hub_files")
def test_a_file_the_store_cannot_delete_fails_the_reaction_and_the_relay_erases_everything_when_it_tries_again(
    worker, monkeypatch
):
    ana = card("Ana López", ANA)
    gone = conversation(ANA, customer=ana)
    path = photo_in_store(gone)
    store = storages["hub_files"]
    delete = store.delete
    store_cannot_delete(monkeypatch, path)
    erased(ana)

    worker()

    assert delivery_of_erased() == ("pending", 1)
    assert list(Conversation.objects.values_list("id", flat=True)) == [gone.id]
    assert Attachment.objects.filter(message__conversation=gone).exists()
    assert store.exists(path)
    assert events(names.CONVERSATION_ERASED) == []

    monkeypatch.setattr(store, "delete", delete)
    EventDelivery.objects.update(next_attempt_at=timezone.now())
    worker()

    assert delivery_of_erased() == ("delivered", 2)
    assert not Conversation.objects.exists()
    assert not Attachment.objects.exists()
    assert store.exists(path) is False
    assert events(names.CONVERSATION_ERASED) == [{"id": str(gone.id)}]
