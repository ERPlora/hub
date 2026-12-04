"""Keeping what a reading brought (``email_inbox.message.store``, ``email_inbox.message.remove_gone``; EMAIL_INBOX-F05,
F06, F08, F14): one conversation per thread, one email per Message-ID, the unread figure, «Important» and «Other», the
customer card by the address, and what is no longer in the mailbox out of the inbox."""

import datetime as dt
import uuid

from django.utils import timezone

from apps.customer.models import Customer
from apps.email_inbox import events as names
from apps.email_inbox.models import Account, Conversation, Folder, Message, OutgoingFile, SenderRule, View

from .conftest import HUB_DB, events, make_account, make_conversation, make_message, run, system

pytestmark = HUB_DB

ANA = "ana@cliente.example"
SENT_AT = dt.datetime(2026, 10, 14, 9, 30, tzinfo=dt.UTC)


def email(uid: int = 1, **fields) -> dict:
    return {
        "uid": uid,
        "message_id": f"m{uid}@cliente.example",
        "from_address": ANA,
        "from_name": "Ana López",
        "to": [{"address": "citas@salon.example", "name": ""}],
        "subject": "Cita el jueves",
        "sent_at": SENT_AT.isoformat(),
        "text": "¿Tenéis hueco el jueves?",
        **fields,
    }


def store(account: Account, *emails: dict, folder: str = "inbox", **fields):
    payload = {
        "account_id": str(account.id),
        "folder": folder,
        "name": "INBOX" if folder == "inbox" else "Sent",
        "uidvalidity": 7,
        "last_uid": max((item["uid"] for item in emails), default=0),
        "emails": list(emails),
        **fields,
    }
    return system("email_inbox.message.store", payload)


def card(name: str, address: str) -> Customer:
    return Customer.objects.get(pk=run("customer.customer.create", {"name": name, "email": address}).id)


# ── A conversation per thread ─────────────────────────────────────────────────────────────────────────────────────


def test_a_new_email_starts_an_open_unread_conversation_with_its_sender():
    account = make_account()

    result = store(account, email(1, cc=[{"address": "luis@cliente.example", "name": "Luis"}]))

    conversation = Conversation.objects.get()
    message = conversation.messages.get()
    assert (result.stored, result.matched) == (1, 0)
    assert (conversation.contact_address, conversation.contact_name, conversation.subject) == (
        ANA,
        "Ana López",
        "Cita el jueves",
    )
    assert (conversation.status, conversation.view, conversation.unread_count) == ("open", "important", 1)
    assert (conversation.last_message_at, conversation.last_message_direction, conversation.last_inbound_at) == (
        SENT_AT,
        "inbound",
        SENT_AT,
    )
    assert conversation.last_message_preview == "¿Tenéis hueco el jueves?"
    assert (message.direction, message.origin, message.status) == ("inbound", "mailbox", "received")
    assert (message.folder, message.uidvalidity, message.uid) == ("inbox", 7, 1)
    assert message.cc == [{"address": "luis@cliente.example", "name": "Luis"}]
    assert events(names.MESSAGE_RECEIVED) == [
        {"id": str(message.id), "conversation_id": str(conversation.id), "account_id": str(account.id)}
    ]


def test_the_other_side_is_whom_the_email_asks_to_be_answered():
    account = make_account()

    store(account, email(1, reply_to=[{"address": "reservas@cliente.example", "name": "Reservas"}]))

    assert Conversation.objects.values_list("contact_address", "contact_name").get() == (
        "reservas@cliente.example",
        "Reservas",
    )


def test_a_reply_joins_its_thread_and_opens_it_again():
    account = make_account()
    store(account, email(1))
    Conversation.objects.update(status=Conversation.Status.CLOSED, unread_count=0)

    store(account, email(2, in_reply_to="m1@cliente.example", sent_at=(SENT_AT + dt.timedelta(hours=1)).isoformat()))

    conversation = Conversation.objects.get()
    assert conversation.messages.count() == 2
    assert (conversation.status, conversation.unread_count) == ("open", 1)
    assert conversation.last_message_at == SENT_AT + dt.timedelta(hours=1)


def test_the_references_thread_an_email_without_in_reply_to():
    account = make_account()
    store(account, email(1))

    store(account, email(2, references="m0@cliente.example m1@cliente.example"))

    assert Conversation.objects.count() == 1


def test_a_reply_read_before_the_email_it_answers_still_shares_its_conversation():
    account = make_account()
    store(account, email(1, in_reply_to="first@salon.example", references="first@salon.example"))

    store(
        account,
        email(7, message_id="first@salon.example", from_address="citas@salon.example", to=[{"address": ANA}]),
        folder="sent",
    )

    assert Conversation.objects.count() == 1
    assert Conversation.objects.get().messages.count() == 2


def test_an_id_inside_another_does_not_thread():
    account = make_account()
    store(account, email(1, references="xfirst@salon.example"))

    store(account, email(7, message_id="first@salon.example", from_address="citas@salon.example"), folder="sent")

    assert Conversation.objects.count() == 2


def test_the_same_sender_without_thread_headers_starts_another_conversation():
    account = make_account()
    store(account, email(1))

    store(account, email(2, subject="Otra cosa"))

    assert Conversation.objects.count() == 2


def test_threads_stay_inside_their_account():
    store(make_account(), email(1))
    other = make_account("info@salon.example")

    store(other, email(2, in_reply_to="m1@cliente.example"))

    assert Conversation.objects.count() == 2


def test_an_email_read_twice_is_kept_once():
    account = make_account()
    store(account, email(1))

    result = store(account, email(1))

    assert (result.stored, result.matched) == (0, 1)
    assert Message.objects.count() == 1
    assert Conversation.objects.get().unread_count == 1
    assert len(events(names.MESSAGE_RECEIVED)) == 1


def test_an_older_email_read_later_does_not_take_the_place_of_the_last_one():
    account = make_account()
    store(account, email(1, sent_at=(SENT_AT + dt.timedelta(days=1)).isoformat(), text="Newest"))

    store(account, email(2, in_reply_to="m1@cliente.example", text="Older"))

    assert Conversation.objects.get().last_message_preview == "Newest"


# ── The first reading: the last 30 days, already closed ───────────────────────────────────────────────────────────


def test_the_history_of_the_first_reading_comes_closed_read_and_without_notices():
    account = make_account(status=Account.Status.IMPORTING)

    store(account, email(1), email(2, in_reply_to="m1@cliente.example"), history=True, last_uid=None)

    conversation = Conversation.objects.get()
    assert (conversation.status, conversation.unread_count) == ("closed", 0)
    assert conversation.messages.count() == 2
    assert events(names.MESSAGE_RECEIVED) == []
    assert not Folder.objects.exists()


def test_the_folder_is_left_where_the_reading_ended():
    account = make_account()

    store(account, email(3), email(5))
    store(account, folder="sent", uidvalidity=9, last_uid=41)

    assert set(Folder.objects.values_list("role", "name", "uidvalidity", "last_uid")) == {
        ("inbox", "INBOX", 7, 5),
        ("sent", "Sent", 9, 41),
    }


def test_each_batch_holds_the_account_a_while_longer():
    account = make_account(sync_claimed_until=timezone.now() + dt.timedelta(seconds=5))

    store(account, email(1))

    account.refresh_from_db()
    assert account.sync_claimed_until > timezone.now() + dt.timedelta(minutes=5)


def test_an_account_disconnected_meanwhile_keeps_nothing():
    account = make_account()
    account_id = account.id
    account.delete()

    result = system(
        "email_inbox.message.store",
        {"account_id": str(account_id), "folder": "inbox", "name": "INBOX", "uidvalidity": 7, "emails": [email(1)]},
    )

    assert (result.found, result.stored) == (False, 0)
    assert not Message.objects.exists()


# ── The sent folder (F14) ─────────────────────────────────────────────────────────────────────────────────────────


def test_an_answer_from_another_mail_program_joins_its_thread_and_stops_the_wait():
    account = make_account()
    store(account, email(1))

    store(
        account,
        email(
            8,
            message_id="r1@salon.example",
            from_address="citas@salon.example",
            from_name="Citas",
            to=[{"address": ANA, "name": "Ana López"}],
            in_reply_to="m1@cliente.example",
            sent_at=(SENT_AT + dt.timedelta(hours=2)).isoformat(),
        ),
        folder="sent",
    )

    conversation = Conversation.objects.get()
    answer = conversation.messages.get(message_id="r1@salon.example")
    assert (answer.direction, answer.origin, answer.status, answer.folder) == ("outbound", "mailbox", "sent", "sent")
    assert (conversation.unread_count, conversation.last_message_direction) == (1, "outbound")
    assert conversation.last_inbound_at == SENT_AT
    assert {event["id"] for event in events(names.MESSAGE_RECEIVED)} == set(
        str(pk) for pk in conversation.messages.values_list("id", flat=True)
    )


def test_a_new_email_from_another_mail_program_starts_a_conversation_with_whom_it_went_to():
    account = make_account()

    store(account, email(8, from_address="citas@salon.example", to=[{"address": ANA, "name": "Ana"}]), folder="sent")

    conversation = Conversation.objects.get()
    assert (conversation.contact_address, conversation.contact_name, conversation.unread_count) == (ANA, "Ana", 0)
    assert (conversation.view, conversation.status) == ("important", "open")


def test_an_email_sent_from_the_hub_read_in_the_sent_folder_is_not_repeated():
    account = make_account()
    conversation = make_conversation(account, unread_count=0)
    file_id = uuid.uuid7()
    sent = make_message(
        conversation,
        "hub1@salon.example",
        direction="outbound",
        origin="hub",
        status="sent",
        attachments=[{"id": str(file_id), "name": "presupuesto.pdf", "content_type": "application/pdf", "size": 9,
                      "content_id": "", "part": ""}],
    )
    OutgoingFile.objects.create(
        id=file_id, account=account, message=sent, name="presupuesto.pdf", content_type="application/pdf", size=9,
        content=b"%PDF-1.7",
    )
    read = email(
        12,
        message_id="hub1@salon.example",
        from_address="citas@salon.example",
        attachments=[{"id": str(uuid.uuid7()), "name": "presupuesto.pdf", "content_type": "application/pdf",
                      "size": 9, "content_id": "", "part": "2"}],
    )

    result = store(account, read, folder="sent")

    sent.refresh_from_db()
    assert (result.stored, result.matched) == (0, 1)
    assert (sent.folder, sent.uidvalidity, sent.uid, sent.in_sent_folder) == ("sent", 7, 12, True)
    assert sent.attachments == [
        {"id": str(file_id), "name": "presupuesto.pdf", "content_type": "application/pdf", "size": 9,
         "content_id": "", "part": "2"}
    ]
    assert not OutgoingFile.objects.exists()
    assert Message.objects.count() == 1
    assert events(names.MESSAGE_RECEIVED) == []


def test_an_email_the_chat_left_in_the_inbox_is_not_repeated_nor_counted_again():
    account = make_account()
    conversation = make_conversation(account, unread_count=1, channel="chat")
    left = make_message(conversation, "c1@salon.example", origin="chat")

    store(account, email(4, message_id="c1@salon.example"))

    left.refresh_from_db()
    conversation.refresh_from_db()
    assert (left.folder, left.uid, left.origin) == ("inbox", 4, "chat")
    assert conversation.unread_count == 1
    assert Message.objects.count() == 1


def test_an_email_read_in_one_folder_keeps_its_place_when_seen_in_the_other():
    account = make_account()
    store(account, email(1))

    store(account, email(30, message_id="m1@cliente.example"), folder="sent")

    assert Message.objects.values_list("folder", "uid").get() == ("inbox", 1)


# ── «Important» and «Other» (F06) ─────────────────────────────────────────────────────────────────────────────────


def test_a_newsletter_starts_in_other():
    account = make_account()

    store(account, email(1, headers={"list-unsubscribe": "<https://news.example/u>"}))

    conversation = Conversation.objects.get()
    assert conversation.view == View.OTHER
    assert conversation.messages.get().headers == {"list-unsubscribe": "<https://news.example/u>"}


def test_what_was_chosen_for_the_sender_decides():
    account = make_account()
    SenderRule.objects.create(account=account, sender=ANA, view=View.OTHER)
    SenderRule.objects.create(account=account, sender="news@shop.example", view=View.IMPORTANT)

    store(account, email(1), email(2, from_address="News@Shop.example", headers={"list-id": "<offers.shop>"}))

    assert dict(Conversation.objects.values_list("contact_key", "view")) == {
        ANA: "other",
        "news@shop.example": "important",
    }


def test_a_persons_email_takes_its_conversation_out_of_other():
    account = make_account()
    store(account, email(1, headers={"auto-submitted": "auto-replied"}))

    store(account, email(2, in_reply_to="m1@cliente.example"))

    assert Conversation.objects.get().view == View.IMPORTANT


def test_a_newsletter_does_not_take_an_important_conversation_to_other():
    account = make_account()
    store(account, email(1))

    store(account, email(2, in_reply_to="m1@cliente.example", headers={"precedence": "bulk"}))

    assert Conversation.objects.get().view == View.IMPORTANT


# ── Attachments ───────────────────────────────────────────────────────────────────────────────────────────────────


def a_file(**fields) -> dict:
    return {"id": str(uuid.uuid7()), "name": "foto.png", "content_type": "image/png", "size": 10, "content_id": "",
            "part": "2", **fields}


def test_a_file_marks_its_conversation_but_a_picture_inside_the_text_does_not():
    account = make_account()
    store(account, email(1, html='<p><img src="cid:logo@salon"></p>', attachments=[a_file(content_id="logo@salon")]))
    assert Conversation.objects.get().has_attachments is False

    store(account, email(2, in_reply_to="m1@cliente.example", attachments=[a_file()]))

    assert Conversation.objects.get().has_attachments is True


# ── The customer card by the address (F08) ────────────────────────────────────────────────────────────────────────


def test_a_conversation_joins_the_one_card_with_its_address():
    ana = card("Ana López", "ANA@cliente.example")
    account = make_account()

    store(account, email(1))

    conversation = Conversation.objects.get()
    assert conversation.customer_id == ana.id
    assert events(names.CUSTOMER_LINKED) == [
        {"id": str(conversation.id), "account_id": str(account.id), "customer_id": str(ana.id)}
    ]


def test_a_form_that_writes_from_the_account_on_behalf_of_a_customer_joins_the_customer_s_card():
    # A web form or a chat on top of email writes from the account's own address with the person in Reply-To: the
    # conversation is the person's, never the account's own.
    ana = card("Ana López", ANA)
    account = make_account("citas@salon.example")
    card("Salón (cuenta)", "citas@salon.example")

    store(
        account,
        email(
            1,
            from_address="citas@salon.example",
            from_name="Ana López",
            reply_to=[{"address": ANA, "name": "Ana López"}],
            headers={"Auto-Submitted": "auto-generated"},
        ),
    )

    conversation = Conversation.objects.get()
    assert (conversation.contact_address, conversation.customer_id, conversation.view) == (ANA, ana.id, "important")


def test_two_cards_with_the_address_join_none_and_the_email_is_kept():
    card("Ana López", ANA)
    card("Ana L.", ANA)
    account = make_account()

    store(account, email(1))

    assert Conversation.objects.get().customer_id is None
    assert Message.objects.count() == 1


def test_a_card_a_person_chose_is_kept():
    card("Ana López", ANA)
    chosen = card("Ana (trabajo)", "ana@trabajo.example")
    account = make_account()
    make_conversation(account, ANA, customer=chosen)
    make_message(Conversation.objects.get(), "m1@cliente.example")

    store(account, email(2, in_reply_to="m1@cliente.example"))

    assert Conversation.objects.get().customer_id == chosen.id


# ── What is no longer in the mailbox ──────────────────────────────────────────────────────────────────────────────


def gone(account: Account, *uids: int, folder: str = "inbox", uidvalidity: int = 7):
    return system(
        "email_inbox.message.remove_gone",
        {"account_id": str(account.id), "folder": folder, "uidvalidity": uidvalidity, "uids": list(uids)},
    )


def test_an_email_deleted_in_the_mailbox_leaves_the_inbox_and_its_conversation_moves_back():
    account = make_account()
    store(account, email(1, text="First"))
    store(account, email(2, in_reply_to="m1@cliente.example", text="Second",
                         sent_at=(SENT_AT + dt.timedelta(hours=1)).isoformat()))

    assert gone(account, 2).removed == 1

    conversation = Conversation.objects.get()
    assert list(conversation.messages.values_list("uid", flat=True)) == [1]
    assert (conversation.last_message_at, conversation.last_message_preview) == (SENT_AT, "First")
    assert conversation.unread_count == 1


def test_a_conversation_left_without_emails_leaves_the_inbox():
    account = make_account()
    store(account, email(1))

    gone(account, 1)

    assert not Conversation.objects.exists()


def test_only_the_emails_of_that_folder_and_its_uidvalidity_go():
    account = make_account()
    store(account, email(1))
    store(account, email(1, message_id="s1@salon.example", from_address="citas@salon.example"), folder="sent")

    assert gone(account, 1, uidvalidity=6).removed == 0
    assert gone(account, 1, folder="sent").removed == 1

    assert list(Message.objects.values_list("folder", flat=True)) == ["inbox"]
