"""The inbox's reactions to Customers (EMAIL_INBOX-F08, F21, F22): a card made, corrected or brought back claims the
conversations of its address that have no card; a deleted card lets them go to another live card of the address; a
merged card hands them to the one that stays; an erased card erases them. Each only fills an empty link, and repeating
it changes nothing."""

from apps.customer.models import Customer
from apps.email_inbox import events as names
from apps.email_inbox.events import REACTIONS, react
from apps.email_inbox.models import Conversation, Note
from base.tenancy.tests.business import A

from .conftest import HUB_DB, events, make_account, make_conversation, make_message, run, system

pytestmark = HUB_DB

ANA = "ana@cliente.example"


def card(name: str, address: str) -> Customer:
    return Customer.objects.get(pk=run("customer.customer.create", {"name": name, "email": address}).id)


def linked() -> dict:
    return dict(Conversation.objects.values_list("contact_key", "customer_id"))


def test_each_event_of_customers_has_its_reaction():
    assert REACTIONS == {
        "customer.customer.created": "email_inbox.conversation.claim_for_customer",
        "customer.customer.updated": "email_inbox.conversation.claim_for_customer",
        "customer.customer.restored": "email_inbox.conversation.claim_for_customer",
        "customer.customer.merged": "email_inbox.conversation.move_customer",
        "customer.customer.deleted": "email_inbox.conversation.release_customer",
        "customer.customer.erased": "email_inbox.conversation.erase_for_customer",
    }


def test_a_card_made_claims_the_conversations_of_its_address_without_a_card():
    account = make_account()
    first = make_conversation(account, "Ana@Cliente.example")
    make_conversation(make_account("info@salon.example"), ANA)
    make_conversation(account, "luis@cliente.example")
    ana = card("Ana López", ANA)
    Conversation.objects.update(customer=None)  # as before the card's event is handed over

    result = react(A, "customer.customer.created", {"id": str(ana.id)})

    assert result.count == 2
    assert linked() == {ANA: ana.id, "luis@cliente.example": None}
    assert {"id": str(first.id), "account_id": str(account.id), "customer_id": str(ana.id)} in events(
        names.CUSTOMER_LINKED
    )


def test_a_card_corrected_to_the_address_claims_them_and_twice_changes_nothing():
    ana = card("Ana López", "ana@old.example")
    make_conversation(make_account(), ANA)
    Customer.objects.filter(pk=ana.pk).update(email=ANA)

    assert system("email_inbox.conversation.claim_for_customer", {"id": str(ana.id)}).count == 1
    assert system("email_inbox.conversation.claim_for_customer", {"id": str(ana.id)}).count == 0


def test_a_card_whose_address_another_live_card_has_claims_nothing():
    ana = card("Ana López", ANA)
    card("Ana L.", ANA)
    make_conversation(make_account(), ANA)

    assert system("email_inbox.conversation.claim_for_customer", {"id": str(ana.id)}).count == 0
    assert linked() == {ANA: None}


def test_a_card_a_person_chose_is_kept():
    chosen = card("Ana (trabajo)", "ana@trabajo.example")
    make_conversation(make_account(), ANA, customer=chosen)
    ana = card("Ana López", ANA)

    assert system("email_inbox.conversation.claim_for_customer", {"id": str(ana.id)}).count == 0
    assert linked() == {ANA: chosen.id}


def test_a_deleted_card_lets_its_conversations_go_to_the_other_live_card_of_the_address():
    ana = card("Ana López", ANA)
    conversation = make_conversation(make_account(), ANA, customer=ana)
    other = card("Ana L.", ANA)
    run("customer.customer.delete", {"id": str(ana.id)})

    assert system("email_inbox.conversation.release_customer", {"id": str(ana.id)}).count == 1

    assert linked() == {ANA: other.id}
    said = events(names.CUSTOMER_LINKED)
    assert {"id": str(conversation.id), "account_id": str(conversation.account_id), "customer_id": None} in said
    assert system("email_inbox.conversation.release_customer", {"id": str(ana.id)}).count == 0


def test_a_card_back_from_the_separate_copy_claims_them_again():
    ana = card("Ana López", ANA)
    make_conversation(make_account(), ANA, customer=ana)
    Customer.objects.filter(pk=ana.pk).update(deleted_at="2026-10-01T00:00:00Z")
    system("email_inbox.conversation.release_customer", {"id": str(ana.id)})
    Customer.objects.filter(pk=ana.pk).update(deleted_at=None)

    react(A, "customer.customer.restored", {"id": str(ana.id)})

    assert linked() == {ANA: ana.id}


def test_a_merged_card_hands_its_conversations_to_the_one_that_stays():
    stays = card("Ana López", ANA)
    absorbed = card("Ana L.", "ana.l@cliente.example")
    make_conversation(make_account(), "ana.l@cliente.example", customer=absorbed)

    payload = {"id": str(stays.id), "absorbed_id": str(absorbed.id)}
    assert system("email_inbox.conversation.move_customer", payload).count == 1
    assert system("email_inbox.conversation.move_customer", payload).count == 0

    assert linked() == {"ana.l@cliente.example": stays.id}


def test_an_erased_card_erases_its_conversations_with_their_notes():
    ana = card("Ana López", ANA)
    account = make_account()
    gone = make_conversation(account, ANA, customer=ana)
    make_message(gone)
    Note.objects.create(conversation=gone, text="Llamarla")
    kept = make_conversation(account, "luis@cliente.example")

    assert system("email_inbox.conversation.erase_for_customer", {"id": str(ana.id)}).count == 1
    assert system("email_inbox.conversation.erase_for_customer", {"id": str(ana.id)}).count == 0

    assert list(Conversation.objects.values_list("id", flat=True)) == [kept.id]
    assert not Note.objects.exists()
    assert events(names.ERASED) == [{"id": str(gone.id), "account_id": str(account.id)}]


def test_another_apps_event_has_no_reaction():
    assert react(A, "customer.customer.tagged", {"id": "x"}) is None
