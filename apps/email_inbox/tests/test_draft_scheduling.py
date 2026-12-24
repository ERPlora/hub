"""Scheduling an email (EMAIL_INBOX-F28, F29): the clock beside «Send» leaves a reply or a new email to leave at a time
to come; it no longer counts as the conversation's one reply, so the composer is free and a conversation may hold
several. Only its author sends it now, changes its time or cancels it (back to a draft, unless another reply is
already there); whoever reaches the account sees it in the conversation, and the person lists their own in «Scheduled»."""

import datetime as dt
import json

import pytest
from live.errors import Conflict, InvalidPayload, NotFound

from apps.email_inbox.models import Account, AccountAccess, Draft, Message

from .conftest import HUB_DB, NOW, as_person, events, make_conversation, post, run
from .drafting import act, leave_now, save, schedule, send, written

pytestmark = HUB_DB

TOMORROW_8 = NOW + dt.timedelta(hours=20)
LATER = NOW + dt.timedelta(days=3)


def seen_in(user, conversation):
    return run("email_inbox.draft.for_conversation", {"conversation_id": str(conversation.id)}, as_person(user))


def scheduled_list(user, **params):
    return run("email_inbox.draft.list", {"scheduled": True, **params}, as_person(user))


# ── Schedule ────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_scheduling_leaves_it_to_go_at_its_time_and_frees_the_composer(clock, citas, lucia, luis):
    draft = written(luis, lucia)

    out = schedule(luis, draft, TOMORROW_8, language="es")

    row = Draft.objects.get(pk=draft.id)
    assert (row.status, row.send_at, row.version, row.language) == ("scheduled", TOMORROW_8, 2, "es")
    assert (out.status, out.send_at, out.mine) == ("scheduled", TOMORROW_8, True)
    assert not Message.objects.filter(direction="outbound").exists()
    assert events("email_inbox.draft.scheduled") == [
        {"id": str(draft.id), "conversation_id": str(lucia.id), "account_id": str(citas.id), "later": True}
    ]
    # The conversation has no reply being written now: another one starts, and both are there.
    seen = seen_in(luis, lucia)
    assert seen.draft is None
    assert [one.id for one in seen.scheduled] == [draft.id]
    another = written(luis, lucia, text="Otra cosa")
    assert schedule(luis, another, LATER).status == "scheduled"
    assert [one.id for one in seen_in(luis, lucia).scheduled] == [draft.id, another.id]


def test_a_new_email_is_scheduled_as_a_reply_is(clock, citas, luis):
    draft = save(luis, account_id=str(citas.id), to=[{"address": "pedidos@proveedor.example"}], subject="Pedido")

    assert schedule(luis, draft, TOMORROW_8).status == "scheduled"
    assert events("email_inbox.draft.scheduled")[0]["conversation_id"] is None


def test_a_time_already_gone_is_refused_saying_why(clock, citas, lucia, luis):
    draft = written(luis, lucia)

    for at in (NOW, NOW - dt.timedelta(minutes=1)):
        with pytest.raises(InvalidPayload) as refused:
            schedule(luis, draft, at)
        assert refused.value.fields == {"send_at": "Pick a time from now on."}
    assert Draft.objects.get(pk=draft.id).status == "draft"


def test_a_time_without_its_zone_is_refused_as_any_wrong_datum(clock, citas, lucia, luis, client):
    draft = written(luis, lucia)
    client.force_login(luis)

    answer = post(client, "/email_inbox/drafts/schedule", {"id": str(draft.id), "version": draft.version, "send_at": "2026-10-16T08:00:00"})

    assert answer.status_code == 422
    assert "send_at" in json.dumps(answer.json())
    assert Draft.objects.get(pk=draft.id).status == "draft"


def test_it_is_checked_as_any_email_before_it_is_scheduled(clock, citas, lucia, luis):
    nobody = written(luis, lucia, to=[])
    with pytest.raises(InvalidPayload) as refused:
        schedule(luis, nobody, TOMORROW_8)
    assert refused.value.fields == {"to": "Enter who it goes to."}

    Account.objects.filter(pk=citas.pk).update(status=Account.Status.PASSWORD_REJECTED)
    with pytest.raises(Conflict) as stopped:
        schedule(luis, nobody, TOMORROW_8)
    assert stopped.value.code == "email_inbox.password_rejected"
    assert Draft.objects.get(pk=nobody.id).status == "draft"


def test_only_its_author_schedules_it_and_only_the_version_they_see(clock, citas, lucia, luis, ana):
    draft = written(luis, lucia)

    with pytest.raises(Conflict) as theirs:
        schedule(ana, draft, TOMORROW_8)
    assert theirs.value.code == "email_inbox.draft_not_yours"

    written(luis, lucia, text="Cambiado en otra pestaña", send_key=str(draft.send_key), version=1)
    with pytest.raises(Conflict) as changed:
        schedule(luis, draft, TOMORROW_8, version=1)
    assert changed.value.code == "email_inbox.draft_changed"


def test_one_on_its_way_is_undone_before_it_is_scheduled(clock, citas, lucia, luis):
    going = send(luis, written(luis, lucia))

    with pytest.raises(Conflict) as refused:
        schedule(luis, going, TOMORROW_8)

    assert refused.value.code == "email_inbox.draft_on_its_way"


def test_a_scheduled_one_is_neither_saved_over_nor_thrown_away_as_a_draft(clock, citas, lucia, luis):
    draft = written(luis, lucia)
    later = schedule(luis, draft, TOMORROW_8)

    with pytest.raises(Conflict) as saved:
        written(luis, lucia, text="Encima", send_key=str(draft.send_key), version=later.version)
    with pytest.raises(Conflict) as discarded:
        act("discard", luis, draft)

    assert {saved.value.code, discarded.value.code} == {"email_inbox.draft_scheduled"}
    assert Draft.objects.get(pk=draft.id).text == "El viernes tenemos sitio."


# ── Change its time ─────────────────────────────────────────────────────────────────────────────────────────────────


def test_changing_its_time_moves_it_and_a_failed_one_is_scheduled_again(clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)

    moved = schedule(luis, later, LATER)

    assert (moved.status, moved.send_at, moved.version) == ("scheduled", LATER, later.version + 1)
    Draft.objects.filter(pk=later.id).update(status=Draft.Status.FAILED, error_message="No salió.")
    again = schedule(luis, moved, LATER + dt.timedelta(hours=1))
    assert (again.status, again.error) == ("scheduled", "")
    assert [event["later"] for event in events("email_inbox.draft.scheduled")] == [True, True, True]


# ── Cancel: a draft again ───────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("state", ["scheduled", "failed"])
def test_cancelling_makes_it_a_draft_again_in_its_composer(state, clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)
    Draft.objects.filter(pk=later.id).update(status=state)

    back = act("cancel_send", luis, later)

    assert (back.status, back.send_at, back.error) == ("draft", None, "")
    assert seen_in(luis, lucia).draft.id == later.id
    assert seen_in(luis, lucia).scheduled == []
    assert [event["id"] for event in events("email_inbox.draft.cancelled")] == [str(later.id)]


@pytest.mark.parametrize("other", ["draft", "sending"])
def test_cancelling_never_steps_on_another_reply_of_its_conversation(other, clock, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)
    present = written(ana, lucia, text="La de Ana")
    if other == "sending":
        send(ana, present)

    with pytest.raises(Conflict) as refused:
        act("cancel_send", luis, later)

    expected = {"draft": "email_inbox.reply_in_progress", "sending": "email_inbox.reply_on_its_way"}[other]
    assert refused.value.code == expected
    row = Draft.objects.get(pk=later.id)
    assert (row.status, row.send_at) == ("scheduled", TOMORROW_8)
    assert Draft.objects.get(pk=present.id).status == other
    # Its time can still be changed.
    assert schedule(luis, later, LATER, version=row.version).send_at == LATER


def test_nobody_else_cancels_it(clock, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)

    with pytest.raises(Conflict) as refused:
        act("cancel_send", ana, later)

    assert refused.value.code == "email_inbox.draft_not_yours"


# ── Send now ────────────────────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("state", ["scheduled", "failed"])
def test_send_now_sends_it_at_once_with_its_id_and_key(state, clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)
    Draft.objects.filter(pk=later.id).update(status=state)

    out = leave_now(luis, later)

    message = Message.objects.get(pk=later.id)
    assert (out.left, out.message_id, message.send_key) == (True, later.id, later.send_key)
    assert list(Draft.objects.values_list("status", flat=True)) == ["handed"]
    assert leave_now(luis, later).message_id == later.id


def test_send_now_of_a_time_changed_elsewhere_sends_nothing(clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)
    moved = schedule(luis, later, LATER)

    out = leave_now(luis, later)

    assert (out.left, out.reason) == (False, "")
    assert not Message.objects.filter(direction="outbound").exists()
    assert leave_now(luis, moved).left is True


def test_send_now_that_cannot_leave_says_why_and_it_stays_as_it_was(clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)
    Account.objects.filter(pk=citas.pk).update(status=Account.Status.PASSWORD_REJECTED)

    out = leave_now(luis, later)

    assert (out.left, "no longer accepts its password" in out.reason) == (False, True)
    row = Draft.objects.get(pk=later.id)
    assert (row.status, row.send_at) == ("scheduled", TOMORROW_8)


def test_its_author_without_the_account_any_more_reads_why_it_does_not_leave(clock, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)
    AccountAccess.objects.filter(person=luis.person).delete()

    out = leave_now(luis, later)

    assert (out.left, out.reason) == (False, "Whoever wrote it no longer has access to citas@salon.example.")
    with pytest.raises(NotFound):
        act("cancel_send", luis, later)


def test_nobody_else_sends_it_now(clock, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)

    with pytest.raises(Conflict) as refused:
        leave_now(ana, later)

    assert refused.value.code == "email_inbox.draft_not_yours"


# ── Where it is seen ────────────────────────────────────────────────────────────────────────────────────────────────


def test_scheduled_lists_the_persons_own_the_soonest_first_and_drafts_does_not(clock, citas, lucia, luis, ana):
    first = schedule(luis, written(luis, lucia), LATER)
    other = make_conversation(citas, "rosa@cliente.example", subject="IVA")
    soon = schedule(luis, written(luis, other), TOMORROW_8)
    Draft.objects.filter(pk=first.id).update(status=Draft.Status.FAILED, error_message="No salió.")
    schedule(ana, written(ana, make_conversation(citas, "eva@cliente.example")), TOMORROW_8)
    kept = save(luis, account_id=str(citas.id), subject="A medias")

    found = scheduled_list(luis)

    assert [(row.id, row.status) for row in found.rows] == [(soon.id, "scheduled"), (first.id, "failed")]
    assert (found.rows[1].error, found.rows[0].send_at, found.rows[0].subject) == ("No salió.", TOMORROW_8, "Re: IVA")
    assert found.rows[0].recipients == "Lucía Ferrer"
    drafts = run("email_inbox.draft.list", {}, as_person(luis))
    assert [row.id for row in drafts.rows] == [kept.id]


def test_scheduled_is_searched_by_its_subject_or_its_text(clock, citas, lucia, luis):
    schedule(luis, written(luis, lucia, text="Mesa para doce"), TOMORROW_8)

    assert scheduled_list(luis, search="doce").total == 1
    assert scheduled_list(luis, search="Cena").total == 1
    assert scheduled_list(luis, search="nada").total == 0


def test_whoever_reaches_the_account_sees_it_in_the_conversation_but_only_its_author_owns_it(clock, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)

    seen = seen_in(ana, lucia).scheduled

    assert [(one.id, one.mine, one.author_name, one.status) for one in seen] == [(later.id, False, "Luis Gil", "scheduled")]


def test_the_list_of_conversations_says_scheduled_or_not_sent_and_a_draft_first(clock, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), TOMORROW_8)

    def row():
        return run("email_inbox.conversation.list", {}, as_person(ana)).rows[0]

    assert (row().scheduled_state, row().draft_author_id) == ("scheduled", None)
    Draft.objects.filter(pk=later.id).update(status=Draft.Status.FAILED)
    assert row().scheduled_state == "failed"
    written(ana, lucia, text="Otra")
    assert (row().scheduled_state, row().draft_author_id) == ("failed", ana.person.pk)


def test_disconnecting_the_account_drops_what_it_had_scheduled(clock, citas, lucia, luis):
    schedule(luis, written(luis, lucia), TOMORROW_8)

    run("email_inbox.account.disconnect", {"account_id": str(citas.id)})

    assert not Draft.objects.exists()
