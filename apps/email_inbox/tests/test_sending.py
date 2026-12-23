"""Answering and writing from an account (EMAIL_INBOX-F12, F13): the email is kept ``queued`` with everything a mail
program writes, in a short transaction with its event, and leaves only after the COMMIT; sending again one that did not
leave. What leaves, against the fake mail servers, is in ``test_services_deliveries.py``."""

import base64
import uuid

import pydantic
import pytest
from django.utils import timezone
from live.errors import Conflict, NotFound

from apps.customer.models import Customer
from apps.email_inbox.models import Conversation, Message, OutgoingFile

from .conftest import HUB_DB, as_person, events, make_account, make_conversation, make_message, run

pytestmark = HUB_DB


@pytest.fixture
def luis(make_user):
    return make_user("luis", first_name="Luis", last_name="Gil")


@pytest.fixture
def citas(luis):
    return make_account("citas@salon.example", people=(luis.person,))


@pytest.fixture
def thread(citas):
    conversation = make_conversation(citas, "ana@cliente.example", contact_name="Ana López", subject="Cita")
    make_message(
        conversation,
        "m1@cliente.example",
        from_address="ana@cliente.example",
        from_name="Ana López",
        subject="Cita",
        text="¿Tenéis hueco el jueves?",
        references="m0@cliente.example",
        reply_to=[{"address": "ana.reservas@cliente.example", "name": "Ana"}],
    )
    return conversation


def key() -> str:
    return str(uuid.uuid4())


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


def send(payload: dict, user) -> object:
    return run("email_inbox.message.send", payload, as_person(user))


def test_a_reply_is_kept_with_what_a_mail_program_writes(luis, citas, thread):
    k = key()
    out = send({"conversation_id": str(thread.id), "text": "El jueves a las 10.", "send_key": k}, luis)

    message = Message.objects.get(pk=out.id)
    assert (out.status, out.conversation_id, out.account_id) == ("queued", thread.id, citas.id)
    assert (message.direction, message.origin, message.status) == ("outbound", "hub", "queued")
    assert (message.from_address, message.from_name) == ("citas@salon.example", "Luis Gil")
    assert message.to == [{"address": "ana.reservas@cliente.example", "name": "Ana"}]
    assert message.subject == "Re: Cita"
    assert (message.in_reply_to, message.references) == ("m1@cliente.example", "m0@cliente.example m1@cliente.example")
    assert message.message_id == f"{k}@salon.example"
    assert str(message.send_key) == k
    assert message.text == "El jueves a las 10."
    assert "wrote:" in message.quoted.splitlines()[0]
    assert message.quoted.splitlines()[1:] == ["> ¿Tenéis hueco el jueves?"]
    assert (message.sent_by, message.sent_by_name) == (luis.person, "Luis Gil")
    assert message.next_attempt_at is not None and message.next_attempt_at <= timezone.now()


def test_the_conversation_stops_waiting_for_a_reply(luis, citas, thread):
    thread.unread_count = 2
    thread.last_message_direction = "inbound"
    thread.save()

    out = send({"conversation_id": str(thread.id), "text": "Hecho", "send_key": key()}, luis)

    thread.refresh_from_db()
    assert (thread.last_message_direction, thread.unread_count) == ("outbound", 0)
    assert (thread.last_message_subject, thread.last_message_preview) == ("Re: Cita", "Hecho")
    assert events("email_inbox.message.sent") == [
        {"id": str(out.id), "conversation_id": str(thread.id), "account_id": str(citas.id)}
    ]


def test_a_reply_goes_to_whoever_sent_the_email_when_it_asks_no_other_address(luis, citas):
    conversation = make_conversation(citas, "ana@cliente.example")
    make_message(conversation, "m1@cliente.example", from_address="ana@cliente.example", from_name="Ana")

    out = send({"conversation_id": str(conversation.id), "text": "Hola", "cc": ["jefa@salon.example"], "send_key": key()}, luis)

    message = Message.objects.get(pk=out.id)
    assert message.to == [{"address": "ana@cliente.example", "name": "Ana"}]
    assert message.cc == [{"address": "jefa@salon.example", "name": ""}]


def test_who_a_reply_goes_to_can_be_changed(luis, thread):
    out = send({"conversation_id": str(thread.id), "to": ["otra@cliente.example"], "send_key": key()}, luis)

    assert Message.objects.get(pk=out.id).to == [{"address": "otra@cliente.example", "name": ""}]


def test_the_files_are_kept_in_the_hub_until_the_mailbox_has_the_email(luis, thread):
    out = send(
        {
            "conversation_id": str(thread.id),
            "text": "Adjunto",
            "attachments": [{"name": "carta.pdf", "content_type": "application/pdf", "data": b64(b"%PDF fake")}],
            "send_key": key(),
        },
        luis,
    )

    [file] = OutgoingFile.objects.filter(message_id=out.id)
    assert (file.name, file.content_type, file.size, bytes(file.content)) == ("carta.pdf", "application/pdf", 9, b"%PDF fake")
    assert Message.objects.get(pk=out.id).attachments == [
        {"id": str(file.id), "name": "carta.pdf", "content_type": "application/pdf", "size": 9, "content_id": "", "part": ""}
    ]
    thread.refresh_from_db()
    assert thread.has_attachments


def test_the_same_key_twice_is_one_email(luis, thread):
    k = key()
    first = send({"conversation_id": str(thread.id), "text": "Hola", "send_key": k}, luis)
    again = send({"conversation_id": str(thread.id), "text": "Hola", "send_key": k}, luis)

    assert again.id == first.id
    assert Message.objects.filter(send_key=k).count() == 1
    assert len(events("email_inbox.message.sent")) == 1


def test_an_account_whose_password_was_rejected_keeps_nothing_and_says_why(luis, citas, thread):
    citas.status = "password_rejected"
    citas.save()

    with pytest.raises(Conflict) as refused:
        send({"conversation_id": str(thread.id), "text": "Hola", "send_key": key()}, luis)

    assert refused.value.code == "email_inbox.password_rejected"
    assert "citas@salon.example" in refused.value.message
    assert not Message.objects.filter(direction="outbound").exists()


def test_a_microsoft_account_whose_permission_stopped_says_to_sign_in_with_microsoft_again(luis, citas, thread):
    citas.status, citas.transport = "password_rejected", "graph"
    citas.save()

    with pytest.raises(Conflict) as refused:
        send({"conversation_id": str(thread.id), "text": "Hola", "send_key": key()}, luis)

    assert refused.value.code == "email_inbox.password_rejected"
    assert refused.value.message == (
        "The account citas@salon.example lost its permission at Microsoft: until someone signs in with Microsoft "
        "again, no email arrives or leaves from it."
    )


def test_an_account_out_of_reach_is_as_if_it_did_not_exist(make_user, thread, citas):
    eva = make_user("eva")

    with pytest.raises(NotFound) as reply:
        send({"conversation_id": str(thread.id), "text": "Hola", "send_key": key()}, eva)
    with pytest.raises(NotFound) as new:
        send({"account_id": str(citas.id), "to": ["a@b.example"], "subject": "Hola", "send_key": key()}, eva)

    assert reply.value.code == new.value.code == "email_inbox.no_access"
    assert not Message.objects.filter(direction="outbound").exists()


# ── EMAIL_INBOX-F13 A new email ──


def test_a_new_email_starts_an_open_conversation_of_the_account(luis, citas):
    out = send(
        {"account_id": str(citas.id), "to": ["Pedidos@Proveedor.example"], "subject": "Pedido de champú",
         "text": "Dos cajas, por favor.", "send_key": key()},
        luis,
    )

    conversation = Conversation.objects.get(pk=out.conversation_id)
    assert (conversation.account, conversation.contact_address, conversation.subject) == (
        citas, "Pedidos@Proveedor.example", "Pedido de champú"
    )
    assert (conversation.status, conversation.view) == ("open", "important")
    message = Message.objects.get(pk=out.id)
    assert (message.subject, message.in_reply_to, message.references, message.quoted) == ("Pedido de champú", "", "", "")
    assert conversation.customer is None


def test_a_new_email_to_a_customers_address_joins_their_card(luis, citas):
    card = Customer.objects.create(name="Reformas Lema", email="lema@cliente.example")

    out = send({"account_id": str(citas.id), "to": ["LEMA@cliente.example"], "subject": "Presupuesto", "send_key": key()}, luis)

    assert Conversation.objects.get(pk=out.conversation_id).customer == card


def test_an_address_two_cards_share_joins_neither(luis, citas):
    Customer.objects.create(name="Lema", email="lema@cliente.example")
    Customer.objects.create(name="Lema bis", email="lema@cliente.example")

    out = send({"account_id": str(citas.id), "to": ["lema@cliente.example"], "subject": "Hola", "send_key": key()}, luis)

    assert Conversation.objects.get(pk=out.conversation_id).customer is None


@pytest.mark.parametrize(
    ("payload", "field", "message"),
    [
        ({"to": ["ana@"], "subject": "Hola"}, "to", '"ana@" is not a valid email address.'),
        ({"to": ["ana@cliente.example"], "cc": ["luis@@salon"], "subject": "Hola"}, "cc", '"luis@@salon" is not a valid email address.'),
        ({"to": [], "subject": "Hola"}, "to", "Enter who it goes to."),
        ({"to": ["ana@cliente.example"]}, "subject", "Write the subject."),
        (
            {"to": ["ana@cliente.example"], "subject": "Hola", "attachments": [{"name": "x.pdf", "data": "no es base64!"}]},
            "attachments",
            "This file could not be read.",
        ),
    ],
)
def test_what_cannot_be_sent_is_said_under_its_field(luis, citas, payload, field, message):
    with pytest.raises(pydantic.ValidationError) as refused:
        send({"account_id": str(citas.id), "send_key": key(), **payload}, luis)

    [error] = refused.value.errors()
    assert error["loc"][0] == field
    assert message in error["msg"]


def test_files_over_what_mail_services_take_are_refused(luis, thread):
    heavy = "A" * ((25 * 1024 * 1024) // 3 * 4 + 8)

    with pytest.raises(pydantic.ValidationError) as refused:
        send({"conversation_id": str(thread.id), "attachments": [{"name": "big.bin", "data": heavy}], "send_key": key()}, luis)

    [error] = refused.value.errors()
    assert error["loc"] == ("attachments",)
    assert "25 MB" in error["msg"]


def test_a_reply_or_a_new_email_never_both(luis, citas, thread):
    with pytest.raises(pydantic.ValidationError):
        send({"conversation_id": str(thread.id), "account_id": str(citas.id), "send_key": key()}, luis)
    with pytest.raises(pydantic.ValidationError):
        send({"send_key": key()}, luis)


# ── Sending again one that did not leave ──


def failed_reply(luis, thread) -> Message:
    out = send({"conversation_id": str(thread.id), "text": "Hola", "send_key": key()}, luis)
    Message.objects.filter(pk=out.id).update(
        status="failed", error_code="email_inbox.refused", error_message="552 too big", next_attempt_at=None
    )
    return Message.objects.get(pk=out.id)


def test_retrying_sends_the_same_email_with_the_same_key(luis, thread):
    failed = failed_reply(luis, thread)

    out = run("email_inbox.message.retry", {"id": str(failed.id)}, as_person(luis))

    again = Message.objects.get(pk=failed.id)
    assert (out.id, out.status, again.status) == (failed.id, "queued", "queued")
    assert (again.message_id, again.send_key) == (failed.message_id, failed.send_key)
    assert (again.error_code, again.error_message) == ("", "")
    assert again.next_attempt_at is not None
    assert len(events("email_inbox.message.sent")) == 2


def test_an_email_that_left_is_never_sent_again(luis, thread):
    failed = failed_reply(luis, thread)
    Message.objects.filter(pk=failed.id).update(status="sent")

    with pytest.raises(Conflict) as refused:
        run("email_inbox.message.retry", {"id": str(failed.id)}, as_person(luis))
    assert refused.value.code == "email_inbox.not_retryable"


def test_an_email_received_is_not_sent_again(luis, thread):
    received = thread.messages.get()

    with pytest.raises(Conflict):
        run("email_inbox.message.retry", {"id": str(received.id)}, as_person(luis))


def test_retrying_from_an_account_out_of_reach_or_with_its_password_rejected(make_user, luis, citas, thread):
    failed = failed_reply(luis, thread)

    with pytest.raises(NotFound):
        run("email_inbox.message.retry", {"id": str(failed.id)}, as_person(make_user("eva")))
    citas.status = "password_rejected"
    citas.save()
    with pytest.raises(Conflict) as refused:
        run("email_inbox.message.retry", {"id": str(failed.id)}, as_person(luis))
    assert refused.value.code == "email_inbox.password_rejected"
