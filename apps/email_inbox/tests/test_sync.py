"""When and how the accounts are read (EMAIL_INBOX-F05, F03): the worker's task claims the accounts due and reads each
one after its COMMIT, the reading's outcome sets the account's state and its next reading, opening the inbox brings the
reading forward, and the inbox warns of an account whose password was refused or whose server has not answered for an
hour."""

import datetime as dt

import pytest
from django.utils import timezone

from apps.email_inbox import events as names
from apps.email_inbox.apps import EmailInboxConfig
from apps.email_inbox.models import Account
from apps.email_inbox.queries import sync as sync_queries
from apps.email_inbox.services import sync
from base import scheduler
from base.tenancy.context import current_alias
from base.tenancy.tests.business import A

from .conftest import HUB_DB, as_person, events, make_account, run, system

pytestmark = HUB_DB


def minutes(count: float) -> dt.timedelta:
    return dt.timedelta(minutes=count)


@pytest.fixture
def readings(monkeypatch):
    """The accounts the task hands to the reading after its COMMIT, without reading any."""
    handed: list = []
    monkeypatch.setattr(sync, "read", lambda scope, account_id: handed.append(account_id))
    return handed


# ── The worker's task ─────────────────────────────────────────────────────────────────────────────────────────────


def test_the_app_reads_its_accounts_every_minute_on_demand_at_the_pace_of_use():
    [task] = [task for task in EmailInboxConfig.scheduled_tasks if task["name"] == "read_accounts"]
    assert task == {
        "name": "read_accounts",
        "operation": "email_inbox.account.sync",
        "cron": "* * * * *",
        "catch_up": "collapse",
        "pending": "email_inbox.account.next_sync",
        "paced_by_use": True,
    }
    assert ("email_inbox", "read_accounts") in scheduler.paced_by_use()


def test_nothing_to_read_has_no_time():
    make_account(sync_due_at=None, status=Account.Status.PASSWORD_REJECTED)

    assert system("email_inbox.account.next_sync").at is None


def test_the_first_account_due_says_when_and_one_being_read_waits_for_its_hold():
    now = timezone.now()
    make_account(sync_due_at=now + minutes(4))
    make_account("info@salon.example", sync_due_at=now - minutes(1), sync_claimed_until=now + minutes(2))

    assert system("email_inbox.account.next_sync").at == now + minutes(2)


def test_the_task_claims_the_accounts_due_and_reads_each_after_its_commit(
    readings, django_capture_on_commit_callbacks
):
    now = timezone.now()
    due = make_account(sync_due_at=now - minutes(1))
    later = make_account("info@salon.example", sync_due_at=now + minutes(3))
    held = make_account("pedidos@salon.example", sync_due_at=now - minutes(1), sync_claimed_until=now + minutes(1))
    rejected = make_account("reservas@salon.example", sync_due_at=None, status=Account.Status.PASSWORD_REJECTED)

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        assert system("email_inbox.account.sync").accounts == 1

    assert readings == [due.id]
    due.refresh_from_db()
    assert due.sync_claimed_until > timezone.now() + minutes(9)
    for other in (later, held, rejected):
        before = other.sync_claimed_until
        other.refresh_from_db()
        assert other.sync_claimed_until == before


def test_an_account_whose_hold_ran_out_is_claimed_again(readings, django_capture_on_commit_callbacks):
    now = timezone.now()
    stuck = make_account(sync_due_at=now - minutes(20), sync_claimed_until=now - minutes(1))

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        system("email_inbox.account.sync")

    assert readings == [stuck.id]


# ── The reading's outcome ─────────────────────────────────────────────────────────────────────────────────────────


def record(account: Account, outcome: str, message: str = ""):
    return system(
        "email_inbox.account.record_sync", {"account_id": str(account.id), "outcome": outcome, "message": message}
    )


def test_a_good_reading_leaves_the_account_connected_and_due_again_in_five_minutes():
    account = make_account(
        status=Account.Status.UNREACHABLE,
        unreachable_since=timezone.now() - minutes(90),
        status_message="timeout",
        sync_claimed_until=timezone.now() + minutes(5),
    )

    record(account, "read")

    account.refresh_from_db()
    now = timezone.now()
    assert (account.status, account.status_message, account.unreachable_since, account.sync_claimed_until) == (
        "connected",
        "",
        None,
        None,
    )
    assert now - minutes(1) < account.synced_at <= now
    assert now + minutes(4) < account.sync_due_at <= now + minutes(5)
    assert events(names.ACCOUNT_SYNCED) == [{"id": str(account.id)}]


def test_the_first_reading_ends_and_the_account_is_connected():
    account = make_account(status=Account.Status.IMPORTING)

    record(account, "read")

    account.refresh_from_db()
    assert account.status == "connected"


def test_a_refused_password_stops_the_readings_until_it_is_corrected():
    account = make_account(sync_due_at=timezone.now())

    record(account, "password_rejected", "[AUTHENTICATIONFAILED] Invalid credentials")

    account.refresh_from_db()
    assert (account.status, account.status_message, account.sync_due_at) == (
        "password_rejected",
        "[AUTHENTICATIONFAILED] Invalid credentials",
        None,
    )
    assert account.failed_at is not None
    assert system("email_inbox.account.next_sync").at is None


def test_a_server_that_does_not_answer_is_tried_again_at_the_next_reading_and_keeps_since_when():
    since = timezone.now() - minutes(30)
    account = make_account(unreachable_since=since)
    fresh = make_account("info@salon.example")

    record(account, "unreachable", "timed out")
    record(fresh, "unreachable", "timed out")

    account.refresh_from_db()
    fresh.refresh_from_db()
    assert (account.status, account.unreachable_since) == ("unreachable", since)
    assert account.sync_due_at > timezone.now() + minutes(4)
    assert fresh.unreachable_since is not None and fresh.failed_at is not None


def test_the_outcome_of_an_account_disconnected_meanwhile_changes_nothing():
    account = make_account()
    Account.objects.filter(pk=account.pk).delete()

    assert record(account, "read").status is None

    assert not Account.objects.exists()
    assert events(names.ACCOUNT_SYNCED) == []


# ── Opening the inbox reads now ───────────────────────────────────────────────────────────────────────────────────


def test_opening_the_inbox_brings_forward_the_reading_of_ones_accounts(
    make_user, told, django_capture_on_commit_callbacks
):
    ana = make_user("ana")
    later = timezone.now() + minutes(4)
    mine = make_account(people=(ana.person,), sync_due_at=later)
    not_mine = make_account("info@salon.example", sync_due_at=later)

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        assert run("email_inbox.account.refresh", {}, as_person(ana)).accounts == 1

    mine.refresh_from_db()
    not_mine.refresh_from_db()
    assert mine.sync_due_at <= timezone.now()
    assert not_mine.sync_due_at == later
    assert told and told[-1][0] == A.key


def test_opening_the_inbox_writes_nothing_when_its_accounts_are_due_or_being_read(
    make_user, told, django_capture_on_commit_callbacks
):
    ana = make_user("ana")
    due = timezone.now() - minutes(1)
    make_account(people=(ana.person,), sync_due_at=due)
    make_account("info@salon.example", people=(ana.person,), sync_due_at=due, sync_claimed_until=due + minutes(10))
    make_account("pedidos@salon.example", people=(ana.person,), sync_due_at=None, status="password_rejected")

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        assert run("email_inbox.account.refresh", {}, as_person(ana)).accounts == 0

    assert told == []


def test_whoever_cannot_read_the_inbox_cannot_bring_it_forward(make_user):
    from live.errors import PermissionDenied

    with pytest.raises(PermissionDenied):
        run("email_inbox.account.refresh", {}, as_person(make_user("ana"), role="hub_none"))


# ── The inbox's warning ───────────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(
    ("fields", "warning"),
    [
        ({"status": "connected"}, None),
        ({"status": "password_rejected"}, "password_rejected"),
        ({"status": "unreachable", "unreachable_since": -61}, "unreachable"),
        ({"status": "unreachable", "unreachable_since": -30}, None),
    ],
)
def test_the_inbox_warns_of_a_refused_password_and_of_a_server_silent_for_over_an_hour(fields, warning):
    now = timezone.now()
    since = fields.pop("unreachable_since", None)
    account = make_account(**fields, unreachable_since=None if since is None else now + minutes(since))

    assert sync_queries.warning_of(account, now) == warning
