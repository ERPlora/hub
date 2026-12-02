"""What the worker costs a business at rest (``base.hub_visits``, ``base.visit_index``).

A business is entered only when its notice, the next run of one of its tasks or the next try of a delivery calls for it,
and otherwise looked into once a minute if someone used it in the last week, once an hour if not. A notice brings one
visit however many workers there are, a LISTEN made again brings every business once, and a task on demand with a time
to come brings the visit at that time.

The clock is the tests' (ticks of 5 s, control read every 12, as the worker's loop); the databases and the LISTEN are
real. A visit is counted by the connections it opens to its business's database.
"""

import datetime as dt
import time
from collections.abc import Iterator, Sequence
from contextlib import contextmanager

import pytest
from django.db.backends.signals import connection_created
from django.utils import timezone

from base import hub_visits, scheduler
from base.hub_visits import HubVisits
from base.tenancy.tests import hubs
from base.tests.test_hub_visits import create_an_item, deliveries, no_task_due_until_tomorrow
from base.tests.test_hub_visits_on_demand import (
    EVERY_MINUTE,
    as_the_owner,
    fire_due_next_run,
    only_automations_with_tasks,
)
from base.tests.valkey_double import FakeValkey
from base.visit_index import ValkeyStore, VisitIndex
from control.models.usage import HubVisit

pytestmark = [pytest.mark.django_db(transaction=True, databases=hubs.HUB_DATABASES)]

START = dt.datetime(2026, 11, 19, 10, 0, 40, tzinfo=dt.UTC)
TICK = dt.timedelta(seconds=5)
MINUTE = dt.timedelta(minutes=1)
HOUR = dt.timedelta(hours=1)
#: The worker reads on control which businesses it serves once a minute: every 12 ticks.
LOOK_EVERY = 12


def ticks_after(start: dt.datetime, length: dt.timedelta) -> list[dt.datetime]:
    return [start + TICK * step for step in range(1, length // TICK + 1)]


@contextmanager
def connections_made() -> Iterator[list[str]]:
    """The alias of every connection opened in the block, in order."""
    made: list[str] = []

    def note(sender, connection, **kwargs):
        made.append(connection.alias)

    connection_created.connect(note, weak=False)
    try:
        yield made
    finally:
        connection_created.disconnect(note)


def entries(workers: Sequence[HubVisits], ticks: Sequence[dt.datetime], *, pause: float = 0.0) -> list[tuple]:
    """``(worker, alias, tick)`` for each business database a worker's pass at ``tick`` entered: its visits."""
    found = []
    with connections_made() as made:
        for step, now in enumerate(ticks, start=1):
            for number, visits in enumerate(workers):
                before = len(made)
                visits.serve(now, look=step % LOOK_EVERY == 0)
                found += [(number, alias, now) for alias in dict.fromkeys(made[before:]) if alias.startswith("hub_")]
            time.sleep(pause)
    return found


def at_rest(*businesses) -> None:
    for hub in businesses:
        no_task_due_until_tomorrow(hub, START)


def shared_valkey_workers(count: int) -> list[HubVisits]:
    valkey = FakeValkey()
    return [
        HubVisits(index=VisitIndex(ValkeyStore(valkey, key="hub:1:base.visits:{due}", ear_key="hub:1:base.visits:{due}:ear")))
        for _ in range(count)
    ]


def test_a_business_nobody_uses_with_nothing_to_do_is_entered_once_an_hour(hub_a, hub_b, worker_visits):
    at_rest(hub_a, hub_b)
    worker_visits.serve(START)

    found = entries([worker_visits], ticks_after(START, 2 * HOUR))

    assert [(alias, now) for _worker, alias, now in found if alias == hubs.HUB_A_ALIAS] == [
        (hubs.HUB_A_ALIAS, START + HOUR),
        (hubs.HUB_A_ALIAS, START + 2 * HOUR),
    ]


def test_a_business_used_in_the_last_week_is_looked_into_once_a_minute(hub_a, hub_b, worker_visits):
    HubVisit.objects.create(host=hub_a.slug, day=(START - dt.timedelta(days=6)).date(), saas_user_id="42")
    at_rest(hub_a, hub_b)
    worker_visits.serve(START)

    found = entries([worker_visits], ticks_after(START, 10 * MINUTE))

    assert [now for _worker, alias, now in found if alias == hubs.HUB_A_ALIAS] == [
        START + MINUTE * minute for minute in range(1, 11)
    ]
    assert [now for _worker, alias, now in found if alias == hubs.HUB_B_ALIAS] == []


def test_a_notice_brings_one_visit_however_many_workers_there_are(hub_a, hub_b):
    at_rest(hub_a, hub_b)
    workers = shared_valkey_workers(2)
    try:
        for visits in workers:
            visits.serve(START)  # every business visited once, by whichever worker took it
        create_an_item(hub_a)

        found = entries(workers, ticks_after(START, 20 * TICK), pause=0.05)
    finally:
        for visits in workers:
            visits.close()

    assert [alias for _worker, alias, _now in found] == [hubs.HUB_A_ALIAS]
    assert any(app == "flow" for app, _status, _attempts in deliveries(hub_a))


def test_two_workers_share_the_businesses_out_and_each_visit_is_one_worker_s(hub_a, hub_b, monkeypatch):
    monkeypatch.setattr(hub_visits, "HUB_PASS_SECONDS", -1.0)  # one business a pass: the next worker takes the next
    at_rest(hub_a, hub_b)
    workers = shared_valkey_workers(2)
    try:
        found = entries(workers, [START, *ticks_after(START, 2 * HOUR)])
    finally:
        for visits in workers:
            visits.close()

    assert sorted((alias, now) for _worker, alias, now in found) == sorted(
        (alias, START + hour * HOUR) for alias in (hubs.HUB_A_ALIAS, hubs.HUB_B_ALIAS) for hour in (0, 1, 2)
    )
    assert {worker for worker, _alias, now in found if now == START} == {0, 1}


class MadeAgainOnce:
    """An ear that hears nothing until its connection is made again (``again``): then every business counts as heard."""

    def __init__(self) -> None:
        self.again = False

    def heard(self, channels):
        if self.again:
            self.again = False
            return None
        return frozenset()

    def close(self) -> None:
        return None


def test_once_the_listen_is_made_again_every_business_is_visited_once(hub_a, hub_b):
    at_rest(hub_a, hub_b)
    ear = MadeAgainOnce()
    visits = HubVisits(ear)
    visits.serve(START)
    ear.again = True

    found = entries([visits], ticks_after(START, MINUTE))

    assert sorted((alias, now) for _worker, alias, now in found) == sorted(
        [(hubs.HUB_A_ALIAS, START + TICK), (hubs.HUB_B_ALIAS, START + TICK)]
    )


def test_a_task_on_demand_with_a_time_to_come_brings_the_visit_at_that_time_and_not_before(hub_a, hub_b, worker_visits):
    only_automations_with_tasks(hub_a)
    start = timezone.now()
    no_task_due_until_tomorrow(hub_a, start)
    worker_visits.serve(start)
    when = start + dt.timedelta(minutes=3, seconds=30)
    created = as_the_owner(
        hub_a, "flow.flow.create", {"name": "Call back", "trigger": {"kind": "at", "at": when.isoformat()}}
    )
    as_the_owner(hub_a, "flow.flow.set_enabled", {"id": str(created.id), "enabled": True})
    deadline = time.monotonic() + 3
    while fire_due_next_run(hub_a) is None and time.monotonic() < deadline:
        worker_visits.serve(start + TICK)  # the notice takes a moment to reach the LISTEN
        time.sleep(0.05)
    minute = scheduler.next_after(EVERY_MINUTE, when - dt.timedelta(microseconds=1))
    assert fire_due_next_run(hub_a) == minute

    ticks = ticks_after(start + TICK, 5 * MINUTE)
    found = [now for _worker, alias, now in entries([worker_visits], ticks) if alias == hubs.HUB_A_ALIAS]

    assert found[0] == min(now for now in ticks if now >= minute)
