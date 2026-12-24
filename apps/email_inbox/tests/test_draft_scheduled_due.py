"""A scheduled email leaves at its time (EMAIL_INBOX-F28, F30): the worker's task of every minute sends it through the
sending queue of every email, once, with the draft's id and key, never before its time nor at a time it was moved
from. One that cannot leave stays as «Not sent» with why, in the language of whoever scheduled it, is told to them
(``email_inbox.draft.failed``) and is not tried again by itself; the others due at once still leave."""

import datetime as dt

import pytest

from apps.email_inbox.models import Draft, Message
from apps.email_inbox.services import draft_sending

from .conftest import HUB_DB, NOW, as_person, events, run, system
from .drafting import cannot_leave, leave_now, save, schedule, send, written

pytestmark = HUB_DB

AT = NOW + dt.timedelta(hours=20)
HOURS_20 = 20 * 3600


def due():
    return system("email_inbox.draft.send_due", {}).emails


def next_due():
    return system("email_inbox.draft.next_due", {}).at


def test_it_leaves_at_its_time_and_not_before(clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), AT)

    assert (next_due(), due()) == (AT, 0)
    clock(HOURS_20 - 1)
    assert due() == 0

    clock(1)
    assert due() == 1

    message = Message.objects.get(pk=later.id)
    assert (message.send_key, message.sent_by_id, message.conversation_id) == (later.send_key, luis.person.pk, lucia.id)
    # Kept, in no list, until its server answers (test_draft_scheduled_refused).
    assert list(Draft.objects.values_list("status", flat=True)) == ["handed"]
    assert next_due() is None
    assert due() == 0


def test_the_first_to_leave_is_the_soonest_of_both_kinds(clock, citas, lucia, luis):
    schedule(luis, written(luis, lucia), AT)
    other = save(luis, account_id=str(citas.id), to=[{"address": "a@b.example"}], subject="Pedido")
    going = send(luis, other)

    assert next_due() == going.send_at


def test_a_time_changed_never_leaves_at_the_old_one(clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), AT)
    schedule(luis, later, AT + dt.timedelta(hours=2))

    clock(HOURS_20)
    assert due() == 0
    assert Draft.objects.get(pk=later.id).status == "scheduled"
    clock(2 * 3600)
    assert due() == 1


@pytest.mark.parametrize("why", ["lost", "stopped", "broken"])
def test_one_that_cannot_leave_is_not_sent_says_why_and_is_told_once(why, clock, citas, lucia, luis, ana, monkeypatch):
    later = schedule(luis, written(luis, lucia), AT)
    cannot_leave(why, citas, luis, monkeypatch)
    clock(HOURS_20)

    assert due() == 0

    row = Draft.objects.get(pk=later.id)
    assert (row.status, row.send_at, row.error_message) == ("failed", AT, ENGLISH[why])
    assert events("email_inbox.draft.failed") == [
        {"id": str(later.id), "conversation_id": str(lucia.id), "account_id": str(citas.id)}
    ]
    assert not Message.objects.filter(direction="outbound").exists()
    told = {user.username: run("email_inbox.draft.count_failed", {}, as_person(user)).count for user in (luis, ana)}
    assert told == ({"luis": 0, "ana": 1} if why == "lost" else {"luis": 1, "ana": 0})
    # Not tried again by itself, nor brought back as a draft.
    clock(3600)
    assert (due(), next_due()) == (0, None)
    assert len(events("email_inbox.draft.failed")) == 1
    assert Draft.objects.get(pk=later.id).status == "failed"


def test_one_that_fails_does_not_stop_the_others_due_at_once(clock, citas, lucia, luis, monkeypatch):
    broken = schedule(luis, written(luis, lucia), AT)
    fine = schedule(luis, save(luis, account_id=str(citas.id), to=[{"address": "a@b.example"}], subject="Pedido"), AT)
    real = draft_sending.queue

    def queue(ctx, conversation, data, mail, person):
        if mail["id"] == broken.id:
            real(ctx, conversation, data, mail, person)
            raise RuntimeError("the server of this email fell over")
        return real(ctx, conversation, data, mail, person)

    monkeypatch.setattr(draft_sending, "queue", queue)
    clock(HOURS_20)

    assert due() == 1

    assert list(Message.objects.filter(direction="outbound").values_list("pk", flat=True)) == [fine.id]
    assert Draft.objects.get(pk=broken.id).status == "failed"


def test_a_reply_being_written_in_the_conversation_never_stops_it(clock, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), AT)
    written(ana, lucia, text="La de Ana, a medias")
    clock(HOURS_20)

    assert due() == 1

    assert Message.objects.filter(pk=later.id).exists()
    assert Draft.objects.get(conversation=lucia, status="draft").text == "La de Ana, a medias"


#: Why a scheduled email did not leave, in English and in Spanish: what whoever scheduled it reads.
ENGLISH = {
    "lost": "Whoever wrote it no longer has access to citas@salon.example.",
    "stopped": "The account citas@salon.example no longer accepts its password: until it is corrected, no email arrives or "
    "leaves from it.",
    "broken": "This email could not leave: try sending it again.",
}
SPANISH = {
    "lost": "Quien lo escribió ya no tiene acceso a citas@salon.example.",
    "broken": "Este correo no ha podido salir: vuelve a enviarlo.",
}


@pytest.mark.parametrize("why", sorted(SPANISH))
def test_why_it_did_not_leave_is_in_the_language_it_was_scheduled_in(why, clock, citas, lucia, luis, monkeypatch):
    schedule(luis, written(luis, lucia), AT, language="es")
    cannot_leave(why, citas, luis, monkeypatch)
    clock(HOURS_20)

    due()

    assert Draft.objects.get().error_message == SPANISH[why]


def test_it_quotes_in_the_language_it_was_scheduled_in(clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), AT, language="es")
    clock(HOURS_20)

    due()

    assert "escribió:" in Message.objects.get(pk=later.id).quoted.splitlines()[0]


def test_the_undo_notice_of_an_earlier_send_neither_sends_nor_changes_it(clock, citas, lucia, luis):
    """Undone and scheduled in another tab, the first tab's notice ends: it sends nothing and has nothing to say."""
    going = send(luis, written(luis, lucia))
    back = run("email_inbox.draft.cancel_send", {"id": str(going.id)}, as_person(luis))
    later = schedule(luis, back, AT)

    out = leave_now(luis, going)

    assert (out.left, out.reason) == (False, "")
    row = Draft.objects.get(pk=later.id)
    assert (row.status, row.send_at, row.version) == ("scheduled", AT, later.version)
