"""The models of a conversation, its emails and its notes: keys, defaults, the forms a contact is matched and searched
by, and the database guards (one email per Message-ID in an account, one send per key)."""

from apps.email_inbox.models import Conversation, Message, Note
from apps.email_inbox.tests.conftest import HUB_DB, make_account, make_conversation, make_message, violates

pytestmark = HUB_DB


def test_keys_are_uuid7():
    conversation = make_conversation(make_account())
    message = make_message(conversation)
    note = Note.objects.create(conversation=conversation, text="Llamarla mañana")
    assert {row.pk.version for row in (conversation, message, note)} == {7}


def test_a_new_conversation_is_an_open_important_email_thread():
    conversation = make_conversation(make_account())
    assert (
        conversation.status,
        conversation.view,
        conversation.channel,
        conversation.unread_count,
        conversation.has_attachments,
        conversation.customer,
        conversation.assigned_to,
        conversation.reply_footer,
    ) == ("open", "important", "email", 0, False, None, None, "")


def test_a_new_email_is_one_received_from_the_mailbox():
    message = make_message(make_conversation(make_account()))
    assert (message.direction, message.origin, message.status, message.to, message.attachments) == (
        "inbound",
        "mailbox",
        "received",
        [],
        [],
    )


def test_the_contact_is_kept_for_matching_and_for_searching():
    conversation = make_conversation(make_account(), "Ana.Lopez@Cliente.example", contact_name="  Ána  López 🌸 ")
    assert (conversation.contact_key, conversation.contact_search) == ("ana.lopez@cliente.example", "ana lopez")
    conversation.contact_name = "Ana María"
    conversation.save(update_fields=["contact_name"])
    conversation.refresh_from_db()
    assert conversation.contact_search == "ana maria"


def test_one_email_per_message_id_in_an_account():
    account = make_account()
    make_message(make_conversation(account), "abc@cliente.example")
    assert violates(
        "email_inbox_message_id_unique", lambda: make_message(make_conversation(account), "abc@cliente.example")
    )
    # The same email may reach two accounts of the business (sent to both addresses).
    make_message(make_conversation(make_account("info@salon.example")), "abc@cliente.example")


def test_one_send_per_key():
    conversation = make_conversation(make_account())
    key = "0190f0e2-7c4a-7d1e-8f00-000000000001"
    make_message(conversation, "a@salon.example", direction="outbound", origin="hub", send_key=key)
    assert violates(
        "email_inbox_message_send_key_unique",
        lambda: make_message(conversation, "b@salon.example", direction="outbound", origin="hub", send_key=key),
    )


def test_an_email_is_named_by_its_message_id_and_a_conversation_by_its_contact():
    conversation = make_conversation(make_account(), "ana@cliente.example", contact_name="Ana")
    assert str(conversation) == "Ana <ana@cliente.example>"
    assert str(make_conversation(make_account("info@salon.example"), "luis@cliente.example")) == "luis@cliente.example"
    assert str(make_message(conversation, "abc@cliente.example")) == "abc@cliente.example"


def test_a_conversation_s_emails_go_with_it():
    conversation = make_conversation(make_account())
    make_message(conversation)
    Note.objects.create(conversation=conversation, text="Llamarla mañana")
    conversation.delete()
    assert not Message.objects.exists() and not Note.objects.exists()
    assert not Conversation.objects.exists()
