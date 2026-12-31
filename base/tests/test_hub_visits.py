"""The worker's visits to the businesses with a database of their own (``base.hub_visits``).

A business's events (``live.OutboxEvent``) and its schedule (``base.TaskSchedule``) live in its own database. The worker
enters it (``use_hub``) only when there is something to do there: when its channel says that one of its operations
committed (the notice ``live.outbox.notify`` sends after the COMMIT, heard on a LISTEN of its own), when the next task
of one of its apps that are on, or the next try of a delivery, comes, or at its check (once a minute if someone used it
in the last hour, once an hour if not) that finds what a lost notice did not say. In it, the worker relays the outbox, writes its apps' schedule once per process and runs the
tasks due on that business's own scope, as the system, within a time budget per pass and one business's connection at a
time. A business still being prepared is never entered.

Real databases: the session's two hubs (``hub_a``, ``hub_b``; ``base/tenancy/tests/hubs.py``), committed
(``transaction=True``: the relay releases its connections between steps), and a real LISTEN on control's.
"""

import datetime as dt
import logging
import threading
import time
from collections import Counter
from collections.abc import Iterator
from contextlib import contextmanager
from unittest import mock

import pytest
from django.db import connections
from django.db.backends.base.base import BaseDatabaseWrapper
from django.db.backends.utils import CursorWrapper
from django.utils import timezone
from live.context import OperationContext, Scope
from live.models import OutboxEvent
from live.operations import get as get_operation

from apps.verifactu.models.records import Record
from apps.verifactu.tests.test_fiscal_backlog import record as fiscal_record
from base import activation, apps_on, catalog, hub_visits, relay, scheduler, worker
from base.catalog.register_apps import RegisterResult
from base.models.activation import AppActivation
from base.models.relay import EventDelivery
from base.models.scheduler import TaskSchedule
from base.services import relay_runs
from base.tenancy.context import current, use_control, use_hub
from base.tenancy.tests import hubs
from control.models.hubs import Hub

pytestmark = [
    pytest.mark.django_db(transaction=True, databases=hubs.HUB_DATABASES),
]

EVENT = "demo.item.created"
#: A moment 20 s before a minute: the tasks of every minute are due 20 s after it, long before the check.
BEFORE_A_MINUTE = dt.datetime(2026, 11, 19, 10, 0, 40, tzinfo=dt.UTC)
TICK = dt.timedelta(seconds=5)
#: The check of a business nobody used in the last hour: what finds an event whose notice was lost.
CHECK = hub_visits.CHECK_IDLE


def fresh(hub: Hub) -> Hub:
    return Hub.objects.select_related("cluster").get(pk=hub.pk)


def record(hub: Hub, slug: str) -> OutboxEvent:
    """An event written without its notice (as one whose notice was lost)."""
    with use_hub(fresh(hub)):
        return OutboxEvent.objects.create(scope_kind="host", scope_key=slug, name=EVENT, payload={"id": "1"})


def create_an_item(hub: Hub) -> None:
    """An operation of the business that records an event: its notice goes on the business's channel after the COMMIT."""
    operation = get_operation("demo.item.create")
    ctx = OperationContext(scope=Scope("host", hub.slug), actor="system", permissions=frozenset({"*"}))
    with use_hub(fresh(hub)):
        operation(ctx, operation.input.model_validate({"name": "Soup"}))


def deliveries(hub: Hub) -> list[tuple[str, str, int]]:
    with use_hub(fresh(hub)):
        return sorted(EventDelivery.objects.values_list("app_label", "status", "attempts"))


def turn_off(hub: Hub, labels) -> None:
    with use_hub(fresh(hub)):
        AppActivation.objects.filter(host=hub.slug, app__in=list(labels)).update(state="off")


def with_tasks() -> set[str]:
    return {task.app_label for task in scheduler.tasks()}


def something_to_send(hub: Hub, since: dt.datetime) -> None:
    """A VeriFactu record of ``hub`` still to send since ``since``: the queue's task, which runs on demand, has work from
    the first minute after it."""
    with use_hub(fresh(hub)):
        waiting = fiscal_record(Record.Status.PENDING, since)
        Record.objects.filter(pk=waiting.pk).update(next_attempt_at=since)


def no_task_due_until_tomorrow(hub: Hub, now: dt.datetime) -> None:
    """Its schedule written, every task of it a day away: nothing but a notice, a delivery's next try or its check
    wakes it (Automations stays on: it hears every event)."""
    with use_hub(fresh(hub)):
        scheduler.sync(now)
        TaskSchedule.objects.update(next_run=now + dt.timedelta(days=1))


@contextmanager
def transactions() -> Iterator[Counter]:
    """How many transactions each alias ran in the block: each one committed or rolled back, and each statement sent
    outside one (autocommit: a transaction of its own); under ``"tasks"``, by alias too, the tasks that ran."""
    counted: Counter = Counter()
    real_commit, real_rollback, real_execute = (
        BaseDatabaseWrapper._commit,
        BaseDatabaseWrapper._rollback,
        CursorWrapper._execute,
    )
    real_claim = relay_runs.run_next_due_task

    def commit(self):
        counted[self.alias] += 1
        return real_commit(self)

    def rollback(self):
        counted[self.alias] += 1
        return real_rollback(self)

    def execute(self, sql, params, *ignored):
        if not self.db.in_atomic_block:
            counted[self.db.alias] += 1
        return real_execute(self, sql, params, *ignored)

    def claim(now, **kwargs):
        outcome = real_claim(now, **kwargs)
        if outcome is not None:
            counted[("tasks", current().alias)] += 1
        return outcome

    with (
        mock.patch.object(BaseDatabaseWrapper, "_commit", commit),
        mock.patch.object(BaseDatabaseWrapper, "_rollback", rollback),
        mock.patch.object(CursorWrapper, "_execute", execute),
        mock.patch.object(relay_runs, "run_next_due_task", claim),
    ):
        yield counted


def serve_until(visits, now: dt.datetime, done, *, seconds: float = 3.0) -> bool:
    """Serve at ``now`` (the clock stands still) until ``done()``, for ``seconds`` of real time at most: a notice
    takes a moment to reach the LISTEN."""
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        visits.serve(now)
        if done():
            return True
        time.sleep(0.05)
    return False


# ── What a business at rest costs ─────────────────────────────────────────────────────────────────────────────────


def look_every_tick(hub: Hub, now: dt.datetime) -> None:
    """What the worker did in every business on every tick before: its outbox relayed and its due tasks run."""
    scope = Scope("host", hub.slug)
    with use_hub(fresh(hub)):
        relay.run(now)
        scheduler.run_due(now, scope=scope, active=apps_on.active_apps(scope))


def test_a_minute_at_rest_costs_a_business_no_visit_where_looking_on_every_tick_spent_over_36_transactions(
    hub_a, hub_b, worker_visits, monkeypatch
):
    """Two businesses at rest with every app on, the same minute: ``hub_b`` looked into on every tick of 5 s as before,
    ``hub_a`` visited by the worker. Every task runs on demand: those whose cron comes in that minute (VeriFactu's queue
    and Automations', every minute) run only in ``hub_b``, where the minute of their cron came before anybody asked
    them, never in ``hub_a``, where they have nothing to do. So the worker does not enter ``hub_a`` in that minute at
    all, where looking on every tick spent over 36 transactions."""
    monkeypatch.setattr(scheduler, "_execute", lambda name, scope=None: None)
    with use_hub(fresh(hub_b)):
        scheduler.sync(BEFORE_A_MINUTE)
    Hub.objects.filter(pk=hub_b.pk).update(status=Hub.Status.REQUESTED)  # the worker leaves it to the old way
    worker_visits.serve(BEFORE_A_MINUTE)
    ticks = [BEFORE_A_MINUTE + TICK * step for step in range(1, 13)]

    with transactions() as counted:
        for now in ticks:
            look_every_tick(hub_b, now)
            worker_visits.serve(now)

    before = counted[hubs.HUB_B_ALIAS] - counted[("tasks", hubs.HUB_B_ALIAS)]
    after = counted[hubs.HUB_A_ALIAS] - counted[("tasks", hubs.HUB_A_ALIAS)]
    on_demand = sum(
        1
        for task in scheduler.tasks()
        if task.pending is not None and scheduler.next_after(task.cron, BEFORE_A_MINUTE) <= ticks[-1]
    )
    assert counted[("tasks", hubs.HUB_A_ALIAS)] + on_demand == counted[("tasks", hubs.HUB_B_ALIAS)] >= 4
    assert counted[("tasks", hubs.HUB_A_ALIAS)] == 0
    assert before >= 36 and after == 0, (before, after)
    with use_hub(fresh(hub_a)):
        queue = TaskSchedule.objects.get(app_label="verifactu", name="process_queue")
    assert (queue.last_run, queue.next_run) == (None, None)


def test_an_event_committed_in_a_business_is_relayed_at_the_next_pass_without_waiting_for_its_check(
    hub_a, hub_b, worker_visits
):
    start = BEFORE_A_MINUTE  # no task of either is due in the next 20 s
    worker_visits.serve(start)

    create_an_item(hub_a)

    with hubs.watched() as sent:
        relayed = serve_until(worker_visits, start + TICK, lambda: any(row[0] == "flow" for row in deliveries(hub_a)))
    assert relayed
    with use_hub(fresh(hub_a)):
        assert not OutboxEvent.objects.filter(delivered_at__isnull=True).exists()
    assert hubs.HUB_B_ALIAS not in sent  # its business committed nothing: it is not entered


def test_an_event_whose_notice_was_lost_is_relayed_by_its_check_and_only_once(hub_a, worker_visits):
    start = BEFORE_A_MINUTE
    no_task_due_until_tomorrow(hub_a, start)
    worker_visits.serve(start)
    lost = record(hub_a, hub_a.slug)

    worker_visits.serve(start + TICK)
    assert deliveries(hub_a) == []  # nothing told the worker yet

    worker_visits.serve(start + CHECK)
    once = deliveries(hub_a)
    another_worker = hub_visits.HubVisits()  # a deploy: the old worker and the new one at once
    try:
        another_worker.serve(start + CHECK)
        worker_visits.serve(start + 2 * CHECK)
    finally:
        another_worker.close()

    assert once and all(status == EventDelivery.Status.DELIVERED and attempts == 1 for _app, status, attempts in once)
    assert deliveries(hub_a) == once
    with use_hub(fresh(hub_a)):
        assert OutboxEvent.objects.get(pk=lost.pk).delivered_at is not None


def test_a_task_due_wakes_its_business_before_its_check(hub_a, worker_visits, monkeypatch):
    ran = []
    monkeypatch.setattr(scheduler, "_execute", lambda name, scope=None: ran.append(name))
    something_to_send(hub_a, BEFORE_A_MINUTE)
    worker_visits.serve(BEFORE_A_MINUTE)

    worker_visits.serve(BEFORE_A_MINUTE + 5 * TICK)  # 25 s: the minute of VeriFactu's queue came 5 s ago

    assert "verifactu.contingency.process" in ran


def test_a_delivery_tried_again_wakes_its_business_at_its_next_try(hub_a, worker_visits, monkeypatch):
    real = relay.deliver
    failures = []

    def fails_once(app_label, event):
        if app_label == "flow" and not failures:
            failures.append(event.pk)
            raise RuntimeError("the reaction's server went away")
        return real(app_label, event)

    monkeypatch.setattr(relay, "deliver", fails_once)
    start = BEFORE_A_MINUTE
    no_task_due_until_tomorrow(hub_a, start)
    worker_visits.serve(start)
    record(hub_a, hub_a.slug)
    worker_visits.serve(start + CHECK)  # taken; flow's reaction fails and tries again in 2 s
    assert ("flow", EventDelivery.Status.PENDING, 1) in deliveries(hub_a)

    worker_visits.serve(start + CHECK + TICK)

    assert ("flow", EventDelivery.Status.DELIVERED, 2) in deliveries(hub_a)


def test_between_two_looks_of_control_the_visits_read_nothing_there(hub_a, hub_b, worker_visits):
    """The businesses served are read on control at the worker's passes there (``look``), not on every tick."""
    for hub in (hub_a, hub_b):
        no_task_due_until_tomorrow(hub, BEFORE_A_MINUTE)
    worker_visits.serve(BEFORE_A_MINUTE)

    with transactions() as counted:
        for step in range(1, 12):
            worker_visits.serve(BEFORE_A_MINUTE + TICK * step, look=False)

    assert counted["default"] == 0


def test_a_business_no_longer_served_is_left_from_the_next_look(hub_a, hub_b, worker_visits):
    worker_visits.serve(BEFORE_A_MINUTE)
    Hub.objects.filter(pk=hub_b.pk).update(status=Hub.Status.REQUESTED)
    record(hub_b, hub_b.slug)

    with hubs.watched() as sent:
        worker_visits.serve(BEFORE_A_MINUTE + CHECK, look=True)

    assert hubs.HUB_B_ALIAS not in sent


def test_a_task_of_an_app_that_is_off_does_not_wake_its_business(hub_a, worker_visits):
    turn_off(hub_a, with_tasks())
    worker_visits.serve(BEFORE_A_MINUTE)

    with transactions() as counted:
        for step in range(1, 12):  # their time comes 20 s in, before the check
            worker_visits.serve(BEFORE_A_MINUTE + TICK * step)

    assert counted[hubs.HUB_A_ALIAS] == 0


def test_a_task_of_an_app_that_is_off_is_left_as_it_is_while_the_others_run(hub_a, worker_visits, monkeypatch):
    ran = []
    monkeypatch.setattr(scheduler, "_execute", lambda name, scope=None: ran.append(name))
    turn_off(hub_a, with_tasks() - {"verifactu"})
    something_to_send(hub_a, BEFORE_A_MINUTE)
    worker_visits.serve(BEFORE_A_MINUTE)
    with use_hub(fresh(hub_a)):
        waiting = dict(TaskSchedule.objects.filter(app_label="flow").values_list("name", "next_run"))

    worker_visits.serve(BEFORE_A_MINUTE + 5 * TICK)

    with use_hub(fresh(hub_a)):
        untouched = dict(TaskSchedule.objects.filter(app_label="flow").values_list("name", "next_run"))
    assert ran == ["verifactu.contingency.process"]
    assert waiting and untouched == waiting


def test_the_worker_closes_its_listen_on_the_way_out(monkeypatch):
    closed = []
    monkeypatch.setattr(catalog.register_apps, "register_apps", lambda: RegisterResult(written=0, retired=0, docs_changed=0, skipped=True))
    monkeypatch.setattr(hub_visits.HubVisits, "close", lambda self: closed.append(self))
    stop = threading.Event()
    stop.set()

    assert worker.run(stop) == 0
    assert len(closed) == 1


# ── Where and how it serves each business ─────────────────────────────────────────────────────────────────────────


def test_a_hubs_own_outbox_is_relayed_in_its_own_database_and_a_hub_being_prepared_is_not_entered(
    hub_a, hub_b, worker_visits
):
    Hub.objects.filter(pk=hub_b.pk).update(status=Hub.Status.REQUESTED)
    in_a = record(hub_a, hub_a.slug)
    in_b = record(hub_b, hub_b.slug)

    with use_control():
        worker_visits.serve(timezone.now())

    with use_hub(fresh(hub_a)):
        taken = OutboxEvent.objects.get(pk=in_a.pk)
        relayed_to = set(EventDelivery.objects.filter(event=taken).values_list("app_label", flat=True))
    with use_hub(fresh(hub_b)):
        untouched = OutboxEvent.objects.get(pk=in_b.pk)
    assert taken.delivered_at is not None and "flow" in relayed_to
    assert untouched.delivered_at is None


def test_a_hubs_tasks_are_scheduled_in_its_database_and_run_on_its_own_scope(hub_a, worker_visits, monkeypatch):
    ran = []
    monkeypatch.setattr(
        scheduler, "_execute", lambda name, scope=None: ran.append((name, scope.key, current().alias))
    )
    now = timezone.now()
    something_to_send(hub_a, now)

    worker_visits.serve(now)
    with use_hub(fresh(hub_a)):
        scheduled = TaskSchedule.objects.count()
    assert scheduled == len(scheduler.tasks()) and ran == []  # written once, due at their next time

    worker_visits.serve(now + dt.timedelta(days=2))

    assert ran and {(scope, where) for _name, scope, where in ran} == {(hub_a.slug, hubs.HUB_A_ALIAS)}


def test_a_task_of_an_app_the_hub_has_off_is_not_run(hub_a, worker_visits, monkeypatch):
    ran = []
    monkeypatch.setattr(scheduler, "_execute", lambda name, scope=None: ran.append(name))
    turn_off(hub_a, with_tasks())
    now = timezone.now()

    worker_visits.serve(now)
    worker_visits.serve(now + dt.timedelta(days=2))

    assert ran == []


def test_erploras_own_hub_runs_no_task_of_an_app_its_database_lacks_and_logs_no_error(
    hub_a, worker_visits, monkeypatch, settings, caplog
):
    """Its database was made before Expenses came to the store and no deploy adds an app a hub never turned on: every
    visit failed with «Expenses is turned off in this business», once a minute. Once its tables are made, they run."""
    ran, real = [], scheduler._execute
    monkeypatch.setattr(scheduler, "_execute", lambda name, scope=None: (ran.append(name), real(name, scope)))
    settings.PLATFORM_HUB_SLUG = hub_a.slug
    with use_hub(fresh(hub_a)):
        AppActivation.objects.all().delete()  # born without rows: every app of the store on
    lacking = {label: leaf for label, leaf in hub_a.schema_apps.items() if label != "expense"}
    Hub.objects.filter(pk=hub_a.pk).update(is_platform=True, schema_apps=lacking)
    activation.forget(hub_a.slug)
    now = timezone.now()

    with caplog.at_level(logging.ERROR):
        worker_visits.serve(now)
        worker_visits.serve(now + dt.timedelta(days=2))

    assert [record.getMessage() for record in caplog.records if record.levelno >= logging.ERROR] == []
    assert [name for name in ran if name.startswith("expense.")] == []
    with use_hub(fresh(hub_a)):
        waiting = TaskSchedule.objects.filter(app_label="expense", last_run__isnull=True).count()
    assert waiting == len([task for task in scheduler.tasks() if task.app_label == "expense"]) > 0

    Hub.objects.filter(pk=hub_a.pk).update(schema_apps=hub_a.schema_apps)
    activation.forget(hub_a.slug)
    worker_visits.serve(now + dt.timedelta(days=4))

    assert "expense.reading.resume_due" in ran


def test_a_hub_that_fails_is_logged_and_the_others_are_served(hub_a, hub_b, worker_visits, monkeypatch, caplog):
    real = relay.take

    def broken_in_a(now):
        if current().hub.pk == hub_a.pk:
            raise RuntimeError("the database went away")
        return real(now)

    monkeypatch.setattr(relay, "take", broken_in_a)
    in_b = record(hub_b, hub_b.slug)

    worker_visits.serve(timezone.now())

    with use_hub(fresh(hub_b)):
        assert OutboxEvent.objects.get(pk=in_b.pk).delivered_at is not None
    assert "worker: the hub tenant-a failed" in caplog.text


def test_a_hub_that_failed_is_tried_again_at_the_next_pass(hub_a, worker_visits, monkeypatch):
    real, failures = relay.take, [RuntimeError("the database went away")]

    def fails_once(now):
        if failures:
            raise failures.pop()
        return real(now)

    monkeypatch.setattr(relay, "take", fails_once)
    start = timezone.now()
    worker_visits.serve(start)
    lost = record(hub_a, hub_a.slug)

    worker_visits.serve(start + TICK)

    with use_hub(fresh(hub_a)):
        assert OutboxEvent.objects.get(pk=lost.pk).delivered_at is not None


def test_a_hub_that_failed_waits_for_its_retry_however_soon_the_next_pass_comes(hub_a, worker_visits, monkeypatch):
    """The notices of the others bring passes a moment apart: one whose database is down does not take each of them."""
    tried = []

    def fails(now):
        tried.append(now)
        raise RuntimeError("the database went away")

    monkeypatch.setattr(relay, "take", fails)
    start = timezone.now()
    for quarter in range(20):
        worker_visits.serve(start + quarter * dt.timedelta(seconds=0.25))
    worker_visits.serve(start + TICK)

    assert tried == [start, start + TICK]


def test_a_visit_after_a_notice_that_fails_is_tried_again_at_the_next_pass(hub_a, worker_visits, monkeypatch):
    real, failures = relay.take, [RuntimeError("the database went away")]

    def fails_once(now):
        if failures:
            raise failures.pop()
        return real(now)

    start = BEFORE_A_MINUTE
    no_task_due_until_tomorrow(hub_a, start)
    worker_visits.serve(start)
    monkeypatch.setattr(relay, "take", fails_once)
    create_an_item(hub_a)
    assert serve_until(worker_visits, start + TICK, lambda: not failures)  # its notice heard, the visit failed

    worker_visits.serve(start + 2 * TICK)  # long before its check

    with use_hub(fresh(hub_a)):
        assert not OutboxEvent.objects.filter(delivered_at__isnull=True).exists()


def test_the_events_one_visit_had_no_room_for_are_taken_at_the_next_pass(hub_a, worker_visits, monkeypatch):
    monkeypatch.setattr(relay, "TAKE_PER_TICK", 2)
    start = BEFORE_A_MINUTE
    no_task_due_until_tomorrow(hub_a, start)
    worker_visits.serve(start)
    for _ in range(3):
        record(hub_a, hub_a.slug)

    worker_visits.serve(start + CHECK)
    with use_hub(fresh(hub_a)):
        assert OutboxEvent.objects.filter(delivered_at__isnull=True).count() == 1

    worker_visits.serve(start + CHECK + TICK)  # no notice and long before its next check

    with use_hub(fresh(hub_a)):
        assert not OutboxEvent.objects.filter(delivered_at__isnull=True).exists()


def test_once_its_listen_is_made_again_every_business_is_visited_at_that_pass(hub_a):
    class MadeAgain:
        """An ear with nothing heard at first, then its connection made again: what was notified meanwhile is unknown."""

        answers = [frozenset(), None]

        def heard(self, channels):
            return self.answers.pop(0)

    visits = hub_visits.HubVisits(listener=MadeAgain())
    start = BEFORE_A_MINUTE
    no_task_due_until_tomorrow(hub_a, start)
    visits.serve(start)
    lost = record(hub_a, hub_a.slug)

    visits.serve(start + TICK)  # long before its check

    with use_hub(fresh(hub_a)):
        assert OutboxEvent.objects.get(pk=lost.pk).delivered_at is not None


def test_the_pass_leaves_no_hubs_connection_open(hub_a, hub_b, worker_visits):
    worker_visits.serve(timezone.now())

    open_aliases = {connection.alias for connection in connections.all(initialized_only=True) if connection.connection}
    assert not {hubs.HUB_A_ALIAS, hubs.HUB_B_ALIAS} & open_aliases


def test_the_pass_stops_at_its_budget_and_the_next_one_goes_on_with_the_business_that_waited_longest(
    hub_a, hub_b, worker_visits, monkeypatch
):
    served = []

    def visit(hub, now, **sweep):
        served.append(hub.slug)
        return now + hub_visits.NEXT_PASS  # due again at the next pass

    monkeypatch.setattr(worker_visits, "_visit", visit)
    monkeypatch.setattr(hub_visits, "HUB_PASS_SECONDS", -1.0)  # out of time after the first one
    start = timezone.now()

    for step in range(3):
        worker_visits.serve(start + TICK * step)

    # One, the other, then the first again: every business due gets its turn, however many there are.
    assert served[0] != served[1] and served[2] == served[0]
    assert set(served) == {hub_a.slug, hub_b.slug}


def test_a_hub_that_fails_midway_leaves_no_connection_open_either(hub_a, worker_visits, monkeypatch):
    def opened_then_broke(now):
        OutboxEvent.objects.exists()  # its connection is open now
        raise RuntimeError("the reaction's server went away")

    monkeypatch.setattr(relay, "take", opened_then_broke)

    worker_visits.serve(timezone.now())

    assert not [
        connection
        for connection in connections.all(initialized_only=True)
        if connection.alias == hubs.HUB_A_ALIAS and connection.connection
    ]


@pytest.mark.parametrize("status", [Hub.Status.CANCELLED, Hub.Status.ARCHIVING])
def test_a_business_that_left_still_sends_what_it_owes_the_aeat(hub_a, worker_visits, monkeypatch, status):
    """A business cancelled (or being archived) with records still to send keeps its outbox relayed and its tasks
    run, VeriFactu's queue first: every ticket with a QR reaches the AEAT."""
    ran = []
    monkeypatch.setattr(scheduler, "_execute", lambda name, scope=None: ran.append((name, scope.key)))
    Hub.objects.filter(pk=hub_a.pk).update(status=status)
    pending = record(hub_a, hub_a.slug)
    now = timezone.now()
    something_to_send(hub_a, now)

    worker_visits.serve(now)
    worker_visits.serve(now + dt.timedelta(minutes=2))

    with use_hub(fresh(hub_a)):
        assert OutboxEvent.objects.get(pk=pending.pk).delivered_at is not None
    assert ("verifactu.contingency.process", hub_a.slug) in ran


def served_by(visits, monkeypatch) -> list[str]:
    served: list[str] = []

    def visit(hub, now, **sweep):
        served.append(hub.slug)
        return now + hub_visits.CHECK_IDLE

    monkeypatch.setattr(visits, "_visit", visit)
    visits.serve(timezone.now())
    return served


@pytest.mark.parametrize("status", [Hub.Status.PURGED, Hub.Status.DROPPING, Hub.Status.EXPIRED, Hub.Status.FAILED])
def test_a_hub_whose_database_is_gone_going_or_not_made_is_never_entered(hub_a, worker_visits, monkeypatch, status):
    Hub.objects.filter(pk=hub_a.pk).update(status=status)

    assert served_by(worker_visits, monkeypatch) == []


def test_a_demo_whose_time_is_up_is_never_entered(hub_a, worker_visits, monkeypatch):
    Hub.objects.filter(pk=hub_a.pk).update(is_demo=True, expires_at=timezone.now() - dt.timedelta(minutes=1))

    assert served_by(worker_visits, monkeypatch) == []


def test_a_hub_being_restored_or_moving_to_another_cluster_is_never_entered(hub_a, worker_visits, monkeypatch):
    # Its database is being put back as it was at a moment (base.tenancy.restore) or copied to another cluster
    # (base.tenancy.move): nothing is relayed nor run in it meanwhile.
    from control.models.hubs import Cluster

    Hub.objects.filter(pk=hub_a.pk).update(
        restoring_from=Cluster.objects.create(name="restore", host="writer-restore.example", is_open=False)
    )
    assert served_by(worker_visits, monkeypatch) == []

    Hub.objects.filter(pk=hub_a.pk).update(
        restoring_from=None, moving_to=Cluster.objects.create(name="next", host="writer-next.example")
    )
    assert served_by(worker_visits, monkeypatch) == []
