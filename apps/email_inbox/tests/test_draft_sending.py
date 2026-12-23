"""Sending a draft with a few seconds to take it back (EMAIL_INBOX-F12, F13, F27): «Send» leaves it on its way for 10
seconds; the screen asks for it to leave when its notice ends, and the worker's task of every minute sends it when the
screen was closed. It leaves through the sending queue of every email, once, with the draft's id and key; «Undo»
before that makes it a draft again."""

import base64
import datetime as dt
import uuid

import pytest
from django.utils import translation
from live.errors import Conflict, InvalidPayload, NotFound

from apps.customer.models import Customer
from apps.email_inbox.models import Account, AccountAccess, Conversation, Draft, Message, OutgoingFile

from apps.email_inbox.services import draft_sending

from .conftest import HUB_DB, NOW, as_person, events, make_message, run, system
from .drafting import act, cannot_leave, leave_now, save, send, written

pytestmark = HUB_DB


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
        {"id": str(draft.id), "conversation_id": str(lucia.id), "account_id": str(citas.id), "later": False}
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
    going = send(luis, draft)
    leave_now(luis, going)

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
    going = send(luis, draft)
    clock(10)

    sent = leave_now(luis, going)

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
    going = send(luis, draft)

    leave_now(luis, going)

    assert Message.objects.get(pk=draft.id).in_reply_to == "m1@cliente.example"


def test_asking_again_hands_over_the_same_email(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    going = send(luis, draft)
    first = leave_now(luis, going)

    again = leave_now(luis, going)

    assert (again.left, again.message_id) == (True, first.message_id)
    assert Message.objects.filter(direction="outbound").count() == 1


def test_one_taken_back_does_not_leave_and_its_notice_has_nothing_to_say(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    going = send(luis, draft)
    act("cancel_send", luis, draft)

    out = leave_now(luis, going)

    assert (out.left, out.reason) == (False, "")
    assert (Draft.objects.get(pk=draft.id).status, Draft.objects.get(pk=draft.id).version) == ("draft", 3)
    assert not Message.objects.filter(direction="outbound").exists()


def test_the_timer_of_an_earlier_send_neither_sends_nor_changes_the_one_sent_again(clock, citas, lucia, luis):
    """Tab A sends; tab B undoes it, corrects it and sends it again: A's timer must not send B's before its seconds."""
    draft = written(luis, lucia)
    first = send(luis, draft)
    back = act("cancel_send", luis, draft)
    written(luis, lucia, text="Corregido", send_key=str(draft.send_key), version=back.version)
    clock(5)
    again = send(luis, draft, version=back.version + 1)
    before = Draft.objects.get(pk=draft.id)

    out = leave_now(luis, first)

    assert (first.version, again.version) == (2, 5)
    assert (out.left, out.message_id, out.reason) == (False, None, "")
    row = Draft.objects.get(pk=draft.id)
    assert (row.status, row.version, row.send_at, row.error_message) == ("sending", 5, before.send_at, "")
    assert not Message.objects.filter(direction="outbound").exists()
    assert leave_now(luis, again).left is True
    assert leave_now(luis, first).left is True


def test_a_draft_out_of_reach_is_as_if_it_did_not_exist(clock, citas, lucia, luis, make_user):
    draft = written(luis, lucia)
    going = send(luis, draft)
    stranger = make_user("pablo", first_name="Pablo")

    with pytest.raises(NotFound):
        leave_now(stranger, going)


def test_a_new_email_starts_its_conversation_joined_to_the_card(clock, citas, luis):
    card = Customer.objects.create(name="Frutas Dávila", email="pedidos@frutas.example")
    draft = save(
        luis,
        account_id=str(citas.id),
        to=[{"address": "pedidos@frutas.example", "name": "Frutas Dávila"}],
        subject="Pedido de cítricos",
        text="Dos cajas.",
    )
    going = send(luis, draft)

    sent = leave_now(luis, going)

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
    going = send(luis, draft)
    AccountAccess.objects.filter(person=luis.person).delete()
    clock(10)

    out = leave_now(luis, going)

    assert (out.left, out.reason) == (False, "Whoever wrote it no longer has access to citas@salon.example.")
    assert system("email_inbox.draft.send_due", {}).emails == 0
    row = Draft.objects.get(pk=draft.id)
    assert (row.status, row.error_message) == ("draft", out.reason)
    assert not Message.objects.filter(direction="outbound").exists()
    assert len(events("email_inbox.draft.cancelled")) == 1
    # Told why, and nothing more: the draft and its account stay out of his reach.
    with pytest.raises(NotFound):
        act("cancel_send", luis, draft)
    with pytest.raises(NotFound):
        run("email_inbox.draft.get", {"id": str(draft.id)}, as_person(luis))


def test_one_whose_author_lost_the_account_is_brought_back_by_the_worker_saying_why(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    send(luis, draft)
    AccountAccess.objects.filter(person=luis.person).delete()
    clock(10)

    assert system("email_inbox.draft.send_due", {}).emails == 0

    row = Draft.objects.get(pk=draft.id)
    assert (row.status, row.error_message) == ("draft", "Whoever wrote it no longer has access to citas@salon.example.")


def test_one_whose_account_stopped_meanwhile_comes_back_as_a_draft_saying_why_once(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    going = send(luis, draft)
    Account.objects.filter(pk=citas.pk).update(status=Account.Status.PASSWORD_REJECTED)

    out = leave_now(luis, going)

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


def broken_and_fine(monkeypatch, citas, lucia, luis, *, after_writing=False):
    """Two drafts on their way: the reply breaks as it leaves (before or after its email is written), the new email
    does not."""
    broken = written(luis, lucia)
    send(luis, broken)
    fine = save(luis, account_id=str(citas.id), to=[{"address": "a@b.example"}], subject="Pedido")
    send(luis, fine)
    real = draft_sending.queue

    def queue(ctx, conversation, data, mail, person):
        if mail["id"] != broken.id:
            return real(ctx, conversation, data, mail, person)
        if after_writing:
            real(ctx, conversation, data, mail, person)
        raise RuntimeError("the server of this email fell over")

    monkeypatch.setattr(draft_sending, "queue", queue)
    return broken, fine


def test_one_that_cannot_leave_goes_back_with_why_and_the_others_leave(clock, citas, lucia, luis, monkeypatch):
    broken, fine = broken_and_fine(monkeypatch, citas, lucia, luis)
    clock(10)

    assert system("email_inbox.draft.send_due", {}).emails == 1

    assert Message.objects.filter(pk=fine.id).exists()
    row = Draft.objects.get(pk=broken.id)
    assert (row.status, row.error_message) == ("draft", "This email could not leave: try sending it again.")
    clock(60)
    assert system("email_inbox.draft.send_due", {}).emails == 0


def test_one_that_fails_after_writing_undoes_only_what_it_wrote(clock, citas, lucia, luis, monkeypatch):
    broken, fine = broken_and_fine(monkeypatch, citas, lucia, luis, after_writing=True)
    clock(10)

    assert system("email_inbox.draft.send_due", {}).emails == 1

    assert list(Message.objects.filter(direction="outbound").values_list("pk", flat=True)) == [fine.id]
    assert [event["id"] for event in events("email_inbox.message.sent")] == [str(fine.id)]
    row = Draft.objects.get(pk=broken.id)
    assert (row.status, row.error_message) == ("draft", "This email could not leave: try sending it again.")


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


#: Why a draft came back from its way, in Spanish: what its author reads when the Hub speaks Spanish to them.
SPANISH = {
    "lost": "Quien lo escribió ya no tiene acceso a citas@salon.example.",
    "stopped": "La cuenta citas@salon.example ha dejado de aceptar la contraseña: hasta que se corrija no llega su correo "
    "ni sale nada desde ella.",
    "broken": "Este correo no ha podido salir: vuelve a enviarlo.",
}


@pytest.mark.parametrize("why", sorted(SPANISH))
def test_the_task_says_why_it_did_not_leave_in_its_authors_language(why, clock, citas, lucia, luis, monkeypatch):
    draft = written(luis, lucia)
    run("email_inbox.draft.send", {"id": str(draft.id), "version": draft.version}, as_person(luis, language="es"))
    cannot_leave(why, citas, luis, monkeypatch)
    clock(10)

    system("email_inbox.draft.send_due", {})

    assert Draft.objects.get(pk=draft.id).error_message == SPANISH[why]


# ── Bcc ─────────────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("line", ["to", "cc", "bcc"])
def test_an_address_that_is_not_one_is_refused_and_named(line, clock, citas, lucia, luis):
    good = {"address": "lucia@cliente.example", "name": "Lucía Ferrer"}
    draft = written(luis, lucia, **{line: [good, {"address": "owner@@example"}]})

    with pytest.raises(InvalidPayload) as refused:
        send(luis, draft)

    said = '"owner@@example" is not a valid email address.'
    assert (refused.value.message, refused.value.fields) == (said, {f"{line}.1": said})
    assert Draft.objects.get(pk=draft.id).status == "draft"


def test_every_address_that_is_not_one_is_named_at_once_bcc_too(clock, citas, lucia, luis):
    good = {"address": "lucia@cliente.example", "name": "Lucía Ferrer"}
    draft = written(luis, lucia, to=[good, {"address": "ana@"}], bcc=[{"address": "owner@@example"}])

    with pytest.raises(InvalidPayload) as refused:
        send(luis, draft)

    assert refused.value.fields == {
        "to.1": '"ana@" is not a valid email address.',
        "bcc.0": '"owner@@example" is not a valid email address.',
    }


def test_the_address_that_is_not_one_is_named_in_the_persons_language(clock, citas, lucia, luis):
    draft = written(luis, lucia, bcc=[{"address": "marta.salon.example"}])

    with translation.override("es"), pytest.raises(InvalidPayload) as refused:
        send(luis, draft)

    assert refused.value.fields == {"bcc.0": "«marta.salon.example» no es una dirección de correo válida."}


def test_what_leaves_keeps_its_bcc_and_undo_gives_it_back(clock, citas, lucia, luis):
    bcc = [{"address": "jefa@salon.example", "name": "Marta"}]
    draft = written(luis, lucia, bcc=bcc)
    back = act("cancel_send", luis, send(luis, draft))
    assert [entry.model_dump() for entry in back.bcc] == bcc

    going = send(luis, back)
    left = leave_now(luis, going)

    assert Message.objects.get(pk=left.message_id).bcc == bcc
