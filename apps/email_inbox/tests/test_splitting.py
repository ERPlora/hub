"""Moving an email to a conversation of its own (EMAIL_INBOX-F33): an email of a conversation that is really another
matter becomes a new conversation of its account, open and unassigned, with the same card; «Undo» puts it back where it
was, and the conversation it leaves empty leaves the inbox. It changes only the Hub: the mailbox is never touched. What
answers the moved email comes into its new conversation; the rest of the thread, into the conversation it left."""

import datetime as dt
import re
import uuid

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import Conflict, NotFound

from apps.email_inbox import events as names
from apps.email_inbox.models import Conversation, Draft, Message

from base.tenancy.context import current_alias

from .conftest import HUB_DB, NOW, as_person, events, make_account, make_conversation, make_message, run, system

pytestmark = HUB_DB


@pytest.fixture
def two_matters(citas):
    """Lucía's thread about Saturday's dinner, where her last email asks for another dinner in January."""
    conversation = make_conversation(
        citas, "lucia@cliente.example", contact_name="Lucía Ferrer", subject="Cena del sábado", status="pending"
    )
    make_message(conversation, "l1@cliente.example", from_address="lucia@cliente.example", from_name="Lucía Ferrer",
                 subject="Cena del sábado", text="Somos ocho.", sent_at=NOW - dt.timedelta(hours=3))
    make_message(conversation, "l2@salon.example", direction="outbound", origin="hub", status="sent",
                 from_address="citas@salon.example", to=[{"address": "lucia@cliente.example", "name": ""}],
                 subject="Re: Cena del sábado", text="Os esperamos.", in_reply_to="l1@cliente.example",
                 sent_at=NOW - dt.timedelta(hours=2))
    other = make_message(conversation, "l3@cliente.example", from_address="lucia@cliente.example",
                         from_name="Lucía Ferrer", subject="Otra cena: viernes 8 de enero", text="¿Y el 8 de enero?",
                         in_reply_to="l2@salon.example", references="l1@cliente.example l2@salon.example",
                         attachments=[{"id": "f1", "name": "menu.pdf", "content_type": "application/pdf", "size": 9}],
                         sent_at=NOW - dt.timedelta(hours=1))
    Conversation.objects.filter(pk=conversation.pk).update(
        last_message_at=other.sent_at, last_message_direction="inbound", unread_count=1, has_attachments=True
    )
    return conversation, other


def move(user, message):
    return run("email_inbox.message.move_to_new", {"id": str(message.id)}, as_person(user))


def back(user, message, conversation):
    payload = {"id": str(message.id), "conversation_id": str(conversation.id)}
    return run("email_inbox.message.move_back", payload, as_person(user))


def test_an_email_moves_to_a_new_open_unassigned_conversation_of_its_own(citas, two_matters, luis, ana):
    thread, other = two_matters
    Conversation.objects.filter(pk=thread.pk).update(assigned_to=ana.person, customer=None)

    moved = move(luis, other)

    new = Conversation.objects.get(pk=moved.conversation_id)
    assert (moved.id, moved.from_conversation_id) == (other.id, thread.id)
    assert (new.account_id, new.contact_address, new.contact_name, new.subject) == (
        citas.id, "lucia@cliente.example", "Lucía Ferrer", "Otra cena: viernes 8 de enero"
    )
    assert (new.status, new.assigned_to_id, new.view, new.unread_count) == ("open", None, thread.view, 0)
    assert (new.last_message_at, new.last_message_direction, new.has_attachments) == (other.sent_at, "inbound", True)
    assert list(new.messages.values_list("message_id", flat=True)) == ["l3@cliente.example"]
    thread.refresh_from_db()
    assert (thread.assigned_to_id, thread.status, thread.has_attachments) == (ana.person.id, "pending", False)
    assert (thread.last_message_direction, thread.last_message_subject) == ("outbound", "Re: Cena del sábado")
    assert events(names.MESSAGE_MOVED) == [
        {"id": str(other.id), "conversation_id": str(new.id), "from_conversation_id": str(thread.id),
         "account_id": str(citas.id)}
    ]


def test_undo_puts_it_back_and_the_conversation_left_empty_leaves_the_inbox(citas, two_matters, luis):
    thread, other = two_matters
    moved = move(luis, other)

    again = back(luis, other, thread)

    assert (again.id, again.conversation_id, again.from_conversation_id) == (other.id, thread.id, moved.conversation_id)
    assert not Conversation.objects.filter(pk=moved.conversation_id).exists()
    thread.refresh_from_db()
    assert (thread.messages.count(), thread.last_message_direction, thread.has_attachments) == (3, "inbound", True)
    assert len(events(names.MESSAGE_MOVED)) == 2


def test_a_reply_being_written_in_the_new_conversation_stays_when_it_is_undone(citas, two_matters, luis):
    thread, other = two_matters
    moved = move(luis, other)
    draft = run("email_inbox.draft.save", {"send_key": str(uuid.uuid4()), "version": 0, "text": "Sí, el 8.",
                                           "conversation_id": str(moved.conversation_id), "to": None}, as_person(luis))

    back(luis, other, thread)

    kept = Draft.objects.get(pk=draft.id)
    assert (kept.conversation_id, kept.text, kept.subject) == (None, "Sí, el 8.", "Re: Otra cena: viernes 8 de enero")


def test_a_reply_answering_the_moved_email_from_its_old_conversation_answers_that_conversation(
    citas, two_matters, luis
):
    thread, other = two_matters
    draft = run("email_inbox.draft.save", {"send_key": str(uuid.uuid4()), "version": 0, "text": "Hola",
                                           "conversation_id": str(thread.id), "to": None}, as_person(luis))
    assert draft.answers_id == other.id

    move(luis, other)

    assert Draft.objects.get(pk=draft.id).answers_id is None


def test_the_only_email_of_a_conversation_does_not_move(citas, lucia, luis):
    with pytest.raises(Conflict) as refused:
        move(luis, lucia.messages.get())

    assert refused.value.code == "email_inbox.only_email"
    assert Conversation.objects.count() == 1


def test_an_email_out_of_reach_does_not_move(two_matters, make_user):
    _thread, other = two_matters
    outsider = make_user("eva")

    with pytest.raises(NotFound):
        move(outsider, other)


def test_it_goes_back_only_to_a_conversation_of_its_account(citas, two_matters, luis):
    thread, other = two_matters
    elsewhere = make_conversation(make_account("pedidos@salon.example", people=(luis.person,)), "eva@cliente.example")
    move(luis, other)

    with pytest.raises(NotFound):
        back(luis, other, elsewhere)

    assert Message.objects.get(pk=other.pk).conversation_id != elsewhere.pk


def locked_tables(sql: str) -> list[str]:
    """The tables a ``SELECT … FOR UPDATE`` locks: those it names after ``OF``, else every table it reads."""
    head, _, clause = sql.partition("FOR UPDATE")
    named = clause.split(" OF ", 1)[1] if " OF " in clause else head
    return sorted(set(re.findall(r'"(customer_customer|email_inbox_\w+)"', named)))


def test_moving_locks_the_card_before_the_email_and_its_conversations_and_nothing_else(citas, two_matters, luis):
    thread, other = two_matters
    run("customer.customer.create", {"name": "Lucía Ferrer", "email": "lucia@cliente.example"})

    with CaptureQueriesContext(connections[current_alias()]) as said:
        move(luis, other)

    locks = [locked_tables(query["sql"]) for query in said.captured_queries if "FOR UPDATE" in query["sql"]]
    assert locks[0] == ["customer_customer"]
    assert ["email_inbox_message"] in locks and ["email_inbox_conversation"] in locks
    assert all(tables in (["customer_customer"], ["email_inbox_message"], ["email_inbox_conversation"]) for tables in locks)


# ── What comes after ────────────────────────────────────────────────────────────────────────────────────────────────


def arrives(citas, uid: int, in_reply_to: str, references: str) -> Message:
    item = {"uid": uid, "message_id": f"n{uid}@cliente.example", "from_address": "lucia@cliente.example",
            "subject": "Re", "sent_at": NOW.isoformat(), "in_reply_to": in_reply_to, "references": references}
    system("email_inbox.message.store", {"account_id": str(citas.id), "folder": "inbox", "name": "INBOX",
                                         "uidvalidity": 7, "last_uid": uid, "emails": [item]})
    return Message.objects.get(message_id=f"n{uid}@cliente.example")


def test_what_answers_the_moved_email_comes_into_its_new_conversation_and_the_rest_into_the_old_one(
    citas, two_matters, luis
):
    thread, other = two_matters
    moved = move(luis, other)

    answer = arrives(citas, 10, "l3@cliente.example", "l1@cliente.example l2@salon.example l3@cliente.example")
    rest = arrives(citas, 11, "l2@salon.example", "l1@cliente.example l2@salon.example")

    assert (answer.conversation_id, rest.conversation_id) == (moved.conversation_id, thread.id)
