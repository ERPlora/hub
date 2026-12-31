"""A notice wakes the worker (``base.worker.rest``): between two passes it waits its tick, and a notice that arrives
meanwhile on its one LISTEN brings the next pass at once. A burst makes one pass every ``WAKE_SECONDS`` at most, a stop
request ends the wait, and without notices, or without the LISTEN, the passes keep to the tick.
"""

import datetime as dt
import time

import psycopg
import pytest
from django.db import connection
from live.context import Scope

from base import control_pace, hub_listener, hub_visits, worker
from base.stop_request import StopRequest
from base.tenancy.tests import hubs
from base.tests.test_control_pace import START, at_rest, notify, soon

__all__ = ["at_rest"]

TICK = worker.TICK_SECONDS
WAKE = worker.WAKE_SECONDS


class Clocked:
    """A stop request on a fake clock: each wait moves the clock on and then plays what happens at that moment."""

    def __init__(self, happens=None) -> None:
        self.at, self.waits, self.asked = 0.0, [], False
        self._happens = happens or (lambda at: None)

    def set(self) -> None:
        self.asked = True

    def is_set(self) -> bool:
        return self.asked

    def wait(self, seconds: float) -> bool:
        self.waits.append(seconds)
        self.at += seconds
        self._happens(self.at)
        return self.asked


class Rings:
    """An ear with a notice waiting from ``since`` on the clock of ``stop`` (``None``: never)."""

    def __init__(self, stop: Clocked, since: float | None) -> None:
        self._stop, self._since = stop, since

    def waiting(self) -> bool:
        return self._since is not None and self._stop.at >= self._since


def test_without_a_notice_it_waits_the_whole_tick():
    stop = Clocked()

    worker.rest(stop, Rings(stop, None), TICK)

    assert stop.at == TICK


def test_a_notice_during_the_wait_ends_it_at_once():
    stop = Clocked()

    worker.rest(stop, Rings(stop, since=1.1), TICK)

    assert 1.1 <= stop.at <= 1.1 + WAKE


def test_a_burst_makes_one_pass_every_wake_seconds_at_most():
    stop = Clocked()
    ear, passes = Rings(stop, since=0.0), 0

    while stop.at < TICK:
        worker.rest(stop, ear, TICK)
        passes += 1

    assert 0.1 <= WAKE <= 0.5
    assert passes == TICK / WAKE


def test_a_stop_request_ends_the_wait():
    stop = Clocked(lambda at: stop.set() if at >= 1 else None)

    worker.rest(stop, Rings(stop, None), TICK)

    assert stop.at == 1


def test_a_wait_of_nothing_still_looks_at_the_stop_once():
    stop = Clocked()

    worker.rest(stop, Rings(stop, None), 0)

    assert stop.waits == [0]


@pytest.fixture
def visits(monkeypatch) -> list[tuple[str, dt.datetime]]:
    """The visits the worker makes, each a real one, with its business and its clock."""
    made, visit = [], hub_visits.HubVisits._visit

    def visited(self, hub, now):
        made.append((hub.slug, now))
        return visit(self, hub, now)

    monkeypatch.setattr(hub_visits.HubVisits, "_visit", visited)
    return made


@pytest.fixture
def ears(monkeypatch) -> list[control_pace.Ear]:
    """The ears the worker makes, each on a real LISTEN."""
    made, real = [], control_pace.Ear
    monkeypatch.setattr(control_pace, "Ear", lambda: made.append(real()) or made[-1])
    return made


def run_for(seconds: float, happens) -> None:
    """The worker's loop with its own wait, on a fake clock from ``START``, for ``seconds``; ``happens(at)`` plays
    what happens at each moment of its waits."""

    def moment(at: float) -> None:
        happens(at)
        if at >= seconds:
            stop.set()

    stop = Clocked(moment)
    assert worker.run(stop, clock=lambda: START + dt.timedelta(seconds=stop.at)) == 0


@pytest.mark.django_db(transaction=True, databases=hubs.HUB_DATABASES)
def test_a_business_is_visited_as_soon_as_its_notice_arrives_and_then_the_worker_rests(at_rest, hub_a, visits, ears):
    def happens(at: float) -> None:
        if at == 1.0:
            notify(Scope("host", hub_a.slug).channel)
            assert soon(ears[0].waiting)

    run_for(20, happens)

    assert visits[2:] == [(hub_a.slug, START + dt.timedelta(seconds=1))]
    assert {slug for slug, _at in visits[:2]} == {"tenant-a", "tenant-b"}


@pytest.mark.django_db(transaction=True, databases=hubs.HUB_DATABASES)
def test_with_the_listen_down_the_passes_keep_to_the_tick(at_rest, monkeypatch, caplog):
    def refused() -> psycopg.Connection:
        raise psycopg.OperationalError("connection refused")

    down = control_pace.Ear(hub_listener.Listener(connect=refused))
    monkeypatch.setattr(control_pace, "Ear", lambda: down)
    passes, tick = [], worker.Ticks.tick
    monkeypatch.setattr(worker.Ticks, "tick", lambda self, now: passes.append(now) or tick(self, now))

    run_for(3 * TICK, lambda at: None)

    assert passes == [START + dt.timedelta(seconds=TICK * step) for step in range(3)]
    assert "base.worker.listen_failed" in caplog.text


@pytest.mark.django_db(transaction=True, databases=hubs.HUB_DATABASES)
def test_a_listen_lost_during_the_wait_is_made_again_before_the_tick(at_rest, visits, ears):
    lost = []

    def happens(at: float) -> None:
        pid = ears[0]._listener.pid
        if at == 1.0:
            lost.append(pid)
            with connection.cursor() as cursor:
                cursor.execute("SELECT pg_terminate_backend(%s)", [pid])
        if lost == [pid]:
            time.sleep(0.2)  # the server says goodbye first and closes the connection a moment later

    run_for(20, happens)

    # What was notified meanwhile is unknown: every business is visited, once.
    again = [at for _slug, at in visits[2:]]
    assert len(again) == 2 and len(set(again)) == 1
    assert START + dt.timedelta(seconds=1) <= again[0] < START + dt.timedelta(seconds=TICK)


def test_the_real_stop_request_wakes_the_wait():
    stop = StopRequest()
    stop.set()

    worker.rest(stop, Rings(Clocked(), None), 60)

    assert stop.is_set()
