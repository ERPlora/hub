"""A scheduled email, or one not sent, whose author is gone or no longer reaches its account (EMAIL_INBOX-F29, F30)
would be stuck: nobody else may send it, move it or cancel it. Whoever reaches the account and may answer takes it, as
a draft is taken: it becomes theirs, keeping its state and its time. While its author still reaches the account it is
not taken. The ones not sent show in «Scheduled» and on the bell of whoever reaches the account; whoever lost the
account is told nothing about it."""

import datetime as dt

import pytest
from live.errors import Conflict

from apps.email_inbox.models import AccountAccess, Draft

from .conftest import HUB_DB, NOW, as_person, events, make_account, run, system
from .drafting import act, leave_now, save, schedule, written

pytestmark = HUB_DB

AT = NOW + dt.timedelta(hours=20)


def lose(user, account) -> None:
    AccountAccess.objects.filter(person=user.person, account=account).delete()


def due():
    return system("email_inbox.draft.send_due", {}).emails


def failed_for(user):
    """What «Scheduled», the bell and the device tell ``user`` of the scheduled emails not sent."""
    listed = run("email_inbox.draft.list", {"scheduled": True}, as_person(user)).rows
    count = run("email_inbox.draft.count_failed", {}, as_person(user)).count
    told = run("email_inbox.draft.failed_notices", {}, as_person(user)).rows
    return [(row.id, row.mine) for row in listed], count, [row.id for row in told]


def test_one_whose_author_lost_the_account_is_taken_and_keeps_its_state_and_time(clock, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), AT)
    lose(luis, citas)

    taken = act("take", ana, later)

    row = Draft.objects.get(pk=later.id)
    assert (row.author_id, row.status, row.send_at, row.version) == (ana.person.pk, "scheduled", AT, later.version + 1)
    assert (taken.mine, taken.orphan) == (True, False)
    assert [event["id"] for event in events("email_inbox.draft.taken")] == [str(later.id)]
    # Theirs now: they move it, and it leaves as theirs.
    moved = schedule(ana, taken, AT + dt.timedelta(hours=1))
    assert leave_now(ana, moved).left is True


def test_one_not_sent_whose_author_is_gone_is_taken_and_sent(clock, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), AT)
    Draft.objects.filter(pk=later.id).update(author=None, status=Draft.Status.FAILED, error_message="No salió.")

    taken = act("take", ana, later)

    assert (taken.status, taken.author_name) == ("failed", "Ana Ruiz")
    assert leave_now(ana, taken).left is True


def test_a_new_email_whose_author_lost_the_account_is_taken_too(clock, citas, luis, ana):
    new = save(luis, account_id=str(citas.id), to=[{"address": "pedidos@proveedor.example"}], subject="Pedido")
    later = schedule(luis, new, AT)
    lose(luis, citas)

    assert act("take", ana, later).conversation_id is None
    assert Draft.objects.get(pk=later.id).author_id == ana.person.pk


def test_one_whose_author_still_reaches_the_account_is_not_taken(clock, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), AT)

    with pytest.raises(Conflict) as refused:
        act("take", ana, later)

    assert refused.value.code == "email_inbox.draft_scheduled"
    assert Draft.objects.get(pk=later.id).author_id == luis.person.pk


def test_the_conversation_shows_it_as_one_to_take(clock, citas, lucia, luis, ana):
    schedule(luis, written(luis, lucia), AT)

    def seen():
        return run("email_inbox.draft.for_conversation", {"conversation_id": str(lucia.id)}, as_person(ana))

    assert [(one.mine, one.orphan) for one in seen().scheduled] == [(False, False)]
    lose(luis, citas)
    assert [(one.mine, one.orphan) for one in seen().scheduled] == [(False, True)]


def test_one_not_sent_without_its_author_is_told_to_whoever_reaches_the_account_and_not_to_its_author(
    clock, citas, lucia, luis, ana, make_user
):
    marta = make_user("marta", first_name="Marta")
    make_account("pedidos@salon.example", people=(marta.person,))
    later = schedule(luis, written(luis, lucia), AT)
    lose(luis, citas)
    clock(20 * 3600)

    assert due() == 0

    assert Draft.objects.get(pk=later.id).status == "failed"
    assert failed_for(ana) == ([(later.id, False)], 1, [later.id])
    assert failed_for(luis) == ([], 0, [])
    assert failed_for(marta) == ([], 0, [])
    # Taken, it is the taker's own: still told to them, as any of theirs not sent.
    act("take", ana, later)
    assert failed_for(ana) == ([(later.id, True)], 1, [later.id])


def test_scheduled_does_not_list_one_still_waiting_for_its_time_without_its_author(clock, citas, lucia, luis, ana):
    schedule(luis, written(luis, lucia), AT)
    lose(luis, citas)

    assert failed_for(ana) == ([], 0, [])
