"""Sending a draft with a few seconds to take it back (EMAIL_INBOX-F12, F13, F27): «Send» leaves it on its way for 10
seconds; the screen asks for it to leave when its notice ends, and the worker's task of every minute sends it when the
screen was closed. It leaves through the sending queue of every email, once, with the draft's id and key; «Undo»
before that makes it a draft again."""

import base64
import datetime as dt
import uuid

import pytest
from django.utils import timezone
from live.errors import Conflict, InvalidPayload, NotFound

from apps.customer.models import Customer
from apps.email_inbox.models import Account, AccountAccess, Conversation, Draft, Message, OutgoingFile

from apps.email_inbox.services import draft_sending

from .conftest import HUB_DB, NOW, as_person, events, make_message, run, system

pytestmark = HUB_DB


@pytest.fixture
def clock(monkeypatch):
    """A clock the test moves: it starts at ``NOW``."""
    moment = {"now": NOW}
    monkeypatch.setattr(timezone, "now", lambda: moment["now"])

    def move(seconds: float) -> None:
        moment["now"] += dt.timedelta(seconds=seconds)

    return move


def save(user, **fields):
    payload = {"send_key": str(uuid.uuid4()), "version": 0, **fields}
    return run("email_inbox.draft.save", payload, as_person(user))


def written(user, lucia, **fields):
    fields.setdefault("text", "El viernes tenemos sitio.")
    fields.setdefault("to", [{"address": "lucia@cliente.example", "name": "Lucía Ferrer"}])
    return save(user, conversation_id=str(lucia.id), **fields)


def send(user, draft, version=None):
    return run("email_inbox.draft.send", {"id": str(draft.id), "version": version or draft.version}, as_person(user))


def act(name, user, draft):
    return run(f"email_inbox.draft.{name}", {"id": str(draft.id)}, as_person(user))


# ── Send: on its way, nothing leaves yet ────────────────────────────────────────────────────────────────────────────


def test_send_leaves_it_on_its_way_for_ten_seconds_and_nothing_leaves_yet(clock, citas, lucia, luis):
    draft = written(luis, lucia)

    out = send(luis, draft)

    row = Draft.objects.get(pk=draft.id)
    assert (row.status, row.send_at, row.version) == ("sending", NOW + dt.timedelta(seconds=10), 2)
    assert (out.id, out.send_at, out.conversation_id) == (draft.id, NOW + dt.timedelta(seconds=10), lucia.id)
    # The screen counts its seconds from the server's own clock, not the device's.
    assert out.seconds_left == 10
    assert not Message.objects.filter(direction="outbound").exists()
    assert events("email_inbox.draft.scheduled") == [
        {"id": str(draft.id), "conversation_id": str(lucia.id), "account_id": str(citas.id)}
    ]


def test_what_the_person_does_not_see_is_not_sent(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    written(luis, lucia, text="Cambiado en otra pestaña", send_key=str(draft.send_key), version=1)

    with pytest.raises(Conflict) as refused:
        send(luis, draft, version=1)

    assert refused.value.code == "email_inbox.draft_changed"


def test_only_its_author_sends_it(clock, citas, lucia, luis, ana):
    draft = written(luis, lucia)

    with pytest.raises(Conflict) as refused:
        send(ana, draft)

    assert refused.value.code == "email_inbox.draft_not_yours"


def test_an_account_that_no_longer_takes_its_password_refuses_it_with_why(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    Account.objects.filter(pk=citas.pk).update(status=Account.Status.PASSWORD_REJECTED)

    with pytest.raises(Conflict) as refused:
        send(luis, draft)

    assert refused.value.code == "email_inbox.password_rejected"
    assert "citas@salon.example" in refused.value.message
    assert Draft.objects.get(pk=draft.id).status == "draft"


def test_a_reply_with_nobody_in_to_is_not_sent_and_says_why(clock, citas, lucia, luis):
    draft = written(luis, lucia, to=[])

    with pytest.raises(InvalidPayload) as refused:
        send(luis, draft)

    assert refused.value.fields == {"to": "Enter who it goes to."}
    assert Draft.objects.get(pk=draft.id).status == "draft"


def test_a_new_email_is_checked_as_any_email_before_it_goes(clock, citas, luis):
    nobody = save(luis, account_id=str(citas.id), subject="Pedido")
    wrong = save(luis, account_id=str(citas.id), subject="Pedido", to=[{"address": "pedidos@"}])

    with pytest.raises(InvalidPayload) as no_one:
        send(luis, nobody)
    with pytest.raises(InvalidPayload) as bad:
        send(luis, wrong)

    assert "to" in no_one.value.fields
    assert any(field.startswith("to") for field in bad.value.fields)
    assert set(Draft.objects.values_list("status", flat=True)) == {"draft"}


# ── Undo ────────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_undo_makes_it_a_draft_again(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    send(luis, draft)

    back = act("cancel_send", luis, draft)

    row = Draft.objects.get(pk=draft.id)
    assert (row.status, row.send_at, row.version) == ("draft", None, 3)
    assert (back.status, back.text, back.version) == ("draft", "El viernes tenemos sitio.", 3)
    assert events("email_inbox.draft.cancelled") == [
        {"id": str(draft.id), "conversation_id": str(lucia.id), "account_id": str(citas.id)}
    ]
    assert act("cancel_send", luis, draft).version == 3


def test_undo_once_it_left_says_so(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    send(luis, draft)
    act("send_now", luis, draft)

    with pytest.raises(Conflict) as refused:
        act("cancel_send", luis, draft)

    assert refused.value.code == "email_inbox.already_sent"


def test_nobody_else_takes_it_back(clock, citas, lucia, luis, ana):
    draft = written(luis, lucia)
    send(luis, draft)

    with pytest.raises(Conflict) as refused:
        act("cancel_send", ana, draft)

    assert refused.value.code == "email_inbox.draft_not_yours"


# ── It leaves: from the screen or from the worker ───────────────────────────────────────────────────────────────────


def test_it_leaves_as_any_reply_with_the_drafts_id_key_recipients_and_files(clock, citas, lucia, luis):
    pdf = base64.b64encode(b"%PDF-menu").decode()
    draft = written(
        luis,
        lucia,
        cc=[{"address": "jorge@cliente.example", "name": "Jorge"}],
        attachments=[{"name": "menu.pdf", "content_type": "application/pdf", "data": pdf}],
    )
    send(luis, draft)
    clock(10)

    sent = act("send_now", luis, draft)

    message = Message.objects.get(pk=draft.id)
    assert (sent.left, sent.message_id, sent.conversation_id) == (True, draft.id, lucia.id)
    assert (message.send_key, message.status, message.subject) == (draft.send_key, "queued", "Re: Cena")
    assert message.to == [{"address": "lucia@cliente.example", "name": "Lucía Ferrer"}]
    assert message.cc == [{"address": "jorge@cliente.example", "name": "Jorge"}]
    assert (message.in_reply_to, message.references) == ("m1@cliente.example", "m0@cliente.example m1@cliente.example")
    assert "> ¿Tenéis sitio el viernes?" in message.quoted
    assert (message.sent_by, message.sent_by_name) == (luis.person, "Luis Gil")
    assert [file["name"] for file in message.attachments] == ["menu.pdf"]
    assert list(OutgoingFile.objects.values_list("message", "draft")) == [(message.pk, None)]
    assert not Draft.objects.exists()
    assert events("email_inbox.message.sent") == [
        {"id": str(draft.id), "conversation_id": str(lucia.id), "account_id": str(citas.id)}
    ]


def test_a_reply_answers_the_email_it_was_started_on(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    make_message(lucia, "m2@cliente.example", from_address="lucia@cliente.example", subject="Otra cosa", sent_at=NOW)
    send(luis, draft)

    act("send_now", luis, draft)

    assert Message.objects.get(pk=draft.id).in_reply_to == "m1@cliente.example"


def test_asking_again_hands_over_the_same_email(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    send(luis, draft)
    first = act("send_now", luis, draft)

    again = act("send_now", luis, draft)

    assert (again.left, again.message_id) == (True, first.message_id)
    assert Message.objects.filter(direction="outbound").count() == 1


def test_one_taken_back_does_not_leave(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    send(luis, draft)
    act("cancel_send", luis, draft)

    with pytest.raises(Conflict) as refused:
        act("send_now", luis, draft)

    assert refused.value.code == "email_inbox.draft_taken_back"
    assert not Message.objects.filter(direction="outbound").exists()


def test_a_draft_out_of_reach_is_as_if_it_did_not_exist(clock, citas, lucia, luis, make_user):
    draft = written(luis, lucia)
    send(luis, draft)
    stranger = make_user("pablo", first_name="Pablo")

    with pytest.raises(NotFound):
        act("send_now", stranger, draft)


def test_a_new_email_starts_its_conversation_joined_to_the_card(clock, citas, luis):
    card = Customer.objects.create(name="Frutas Dávila", email="pedidos@frutas.example")
    draft = save(
        luis,
        account_id=str(citas.id),
        to=[{"address": "pedidos@frutas.example", "name": "Frutas Dávila"}],
        subject="Pedido de cítricos",
        text="Dos cajas.",
    )
    send(luis, draft)

    sent = act("send_now", luis, draft)

    conversation = Conversation.objects.get(pk=sent.conversation_id)
    assert (conversation.subject, conversation.customer_id) == ("Pedido de cítricos", card.id)
    assert Message.objects.get(pk=draft.id).to == [{"address": "pedidos@frutas.example", "name": "Frutas Dávila"}]


def test_the_worker_sends_those_whose_time_came_as_their_author(clock, citas, lucia, luis):
    due = written(luis, lucia)
    send(luis, due)
    later = save(luis, account_id=str(citas.id), to=[{"address": "a@b.example"}], subject="Luego")
    clock(5)
    send(luis, later)
    clock(5)

    assert system("email_inbox.draft.next_due", {}).at == NOW + dt.timedelta(seconds=10)
    out = system("email_inbox.draft.send_due", {})

    assert out.emails == 1
    assert Message.objects.get(pk=due.id).sent_by == luis.person
    assert Draft.objects.get().pk == later.id
    assert system("email_inbox.draft.next_due", {}).at == NOW + dt.timedelta(seconds=15)


def test_one_whose_author_lost_the_account_comes_back_as_a_draft_saying_why(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    send(luis, draft)
    AccountAccess.objects.filter(person=luis.person).delete()
    clock(10)

    with pytest.raises(NotFound):
        act("send_now", luis, draft)
    assert system("email_inbox.draft.send_due", {}).emails == 0

    row = Draft.objects.get(pk=draft.id)
    assert (row.status, row.error_message) == ("draft", "Whoever wrote it no longer has access to citas@salon.example.")
    assert not Message.objects.filter(direction="outbound").exists()
    assert len(events("email_inbox.draft.cancelled")) == 1


def test_one_whose_account_stopped_meanwhile_comes_back_as_a_draft_saying_why_once(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    send(luis, draft)
    Account.objects.filter(pk=citas.pk).update(status=Account.Status.PASSWORD_REJECTED)

    out = act("send_now", luis, draft)

    assert (out.left, out.message_id) == (False, None)
    assert "no longer accepts its password" in out.reason
    row = Draft.objects.get(pk=draft.id)
    assert (row.status, row.error_message) == ("draft", out.reason)
    seen = run("email_inbox.draft.for_conversation", {"conversation_id": str(lucia.id)}, as_person(luis)).draft
    assert seen.error == out.reason
    clock(10)
    assert system("email_inbox.draft.send_due", {}).emails == 0
    assert len(events("email_inbox.draft.cancelled")) == 1
    written(luis, lucia, text="Corregido", send_key=str(draft.send_key), version=row.version)
    assert Draft.objects.get(pk=draft.id).error_message == ""


def test_one_that_cannot_leave_goes_back_with_why_and_the_others_leave(clock, citas, lucia, luis, monkeypatch):
    broken = written(luis, lucia)
    send(luis, broken)
    fine = save(luis, account_id=str(citas.id), to=[{"address": "a@b.example"}], subject="Pedido")
    send(luis, fine)
    real = draft_sending.queue

    def queue(ctx, conversation, data, mail, person):
        if mail["id"] == broken.id:
            raise RuntimeError("the server of this email fell over")
        return real(ctx, conversation, data, mail, person)

    monkeypatch.setattr(draft_sending, "queue", queue)
    clock(10)

    assert system("email_inbox.draft.send_due", {}).emails == 1

    assert Message.objects.filter(pk=fine.id).exists()
    row = Draft.objects.get(pk=broken.id)
    assert (row.status, row.error_message) == ("draft", "This email could not leave: try sending it again.")
    clock(60)
    assert system("email_inbox.draft.send_due", {}).emails == 0


def test_one_whose_key_already_left_is_not_sent_twice_and_the_others_leave(clock, citas, lucia, luis):
    left = written(luis, lucia)
    send(luis, left)
    make_message(lucia, "x@salon.example", send_key=uuid.UUID(str(left.send_key)), direction="outbound", origin="hub")
    fine = save(luis, account_id=str(citas.id), to=[{"address": "a@b.example"}], subject="Pedido")
    send(luis, fine)
    clock(10)

    assert system("email_inbox.draft.send_due", {}).emails == 1

    assert Message.objects.filter(send_key=left.send_key).count() == 1
    assert not Draft.objects.exists()


def test_the_task_quotes_in_the_language_its_author_sent_it_in(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    run("email_inbox.draft.send", {"id": str(draft.id), "version": draft.version}, as_person(luis, language="es"))
    clock(10)

    system("email_inbox.draft.send_due", {})

    assert "escribió:" in Message.objects.get(pk=draft.id).quoted.splitlines()[0]
