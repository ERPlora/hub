"""What a visit to a business reads for the worker's metrics (``base.visit_readings``).

At the end of each visit, in the business's own database, the worker reads since when its oldest fiscal record waits to
reach the tax authority and which of its apps failed turning on or are still making their tables, and keeps that in the
cache under one key per business, in the hash slot of the list of visits (``base.visit_index``), for longer than a
business ever goes without a visit: the metrics (``base.metrics``) read every business's in one call. The readings are
read in the session's real hub databases; the cache is the suite's, the process's memory refusing what a Valkey cluster
refuses.
"""

import datetime as dt
import logging
import time

import pytest
from django.core.cache import cache
from django.utils import timezone
from live.context import Scope
from redis.crc import key_slot
from redis.exceptions import ConnectionError as RedisConnectionError

from apps.verifactu.models.config import Environment
from apps.verifactu.models.records import Record
from apps.verifactu.tests.test_fiscal_backlog import record
from base import activation, apps_on, hub_visits, visit_index, visit_readings
from base.models.activation import AppActivation
from base.tenancy.context import use_hub
from base.tenancy.tests import hubs
from base.visit_readings import Reading

NOW = dt.datetime(2026, 11, 1, 10, 0, tzinfo=dt.UTC)
MINUTE = dt.timedelta(minutes=1)
NOTHING = Reading(fiscal_since=None, failed_apps=0, creating_since=())

hub_db = pytest.mark.django_db(transaction=True, databases=hubs.HUB_DATABASES)


def waiting(hub, app: str, state: str, since: dt.datetime) -> None:
    """``app`` of ``hub``'s business, in its own database, ``state`` since ``since`` (``changed_at``: when it was asked
    for while ``creating``; its last failure while ``failed``)."""
    with use_hub(hub):
        AppActivation.objects.filter(host=hub.slug, app=app).update(state=state, changed_at=since)


def read_in(hub, *, leave_out: frozenset[str] = frozenset()) -> Reading:
    """``hub``'s reading in its own database, with the apps it has on but ``leave_out``."""
    with use_hub(hub):
        on = apps_on.active_apps(Scope("host", hub.slug)) - leave_out
        return visit_readings.read(hub.slug, on)


# ── What a visit reads ──────────────────────────────────────────────────────────────────────────────────────────────


@hub_db
def test_a_business_with_nothing_waiting_reads_nothing_pending_and_no_app_turning_on(hub_a):
    assert read_in(hub_a) == NOTHING


@hub_db
def test_the_oldest_production_record_still_to_send_is_read(hub_a):
    now = timezone.now()
    with use_hub(hub_a):
        record(Record.Status.PENDING, now - 6 * MINUTE)
        record(Record.Status.PENDING, now - 25 * MINUTE)
        record(Record.Status.ACCEPTED, now - 60 * MINUTE)
        record(Record.Status.PENDING, now - 180 * MINUTE, environment=Environment.TESTING)

    assert read_in(hub_a).fiscal_since == now - 25 * MINUTE


@hub_db
def test_an_app_with_a_fiscal_queue_that_is_off_is_never_asked(hub_a):
    with use_hub(hub_a):
        record(Record.Status.PENDING, timezone.now() - 30 * MINUTE)

    assert read_in(hub_a, leave_out=frozenset({"verifactu"})).fiscal_since is None


@hub_db
def test_the_apps_that_failed_and_those_still_making_their_tables_are_read(hub_a):
    """``on`` and ``off`` are no app turning on, and an app this code no longer knows never counts."""
    now = timezone.now()
    waiting(hub_a, "website", activation.CREATING, now - 11 * MINUTE)
    waiting(hub_a, "printing", activation.CREATING, now - 9 * MINUTE)
    waiting(hub_a, "flow", activation.FAILED, now - MINUTE)
    waiting(hub_a, "payment", activation.ON, now - 60 * MINUTE)
    waiting(hub_a, "table", activation.OFF, now - 60 * MINUTE)
    with use_hub(hub_a):
        AppActivation.objects.create(host=hub_a.slug, app="gone_app", state=activation.FAILED, chosen=True)

    found = read_in(hub_a)

    assert found.failed_apps == 1
    assert sorted(found.creating_since) == [now - 11 * MINUTE, now - 9 * MINUTE]


def test_an_app_is_stuck_once_failed_or_once_making_its_tables_for_over_10_minutes_when_asked():
    """The time is the metrics' when they publish, not the visit's: an app still making its tables becomes stuck while
    its business waits for its next visit."""
    reading = Reading(fiscal_since=None, failed_apps=1, creating_since=(NOW - 9 * MINUTE, NOW - 30 * MINUTE))

    assert reading.stuck_apps(NOW) == 2
    assert reading.stuck_apps(NOW + MINUTE) == 2
    assert reading.stuck_apps(NOW + 2 * MINUTE) == 3


def test_every_app_that_keeps_a_fiscal_queue_is_asked_and_the_oldest_answer_wins(monkeypatch):
    class Queue:
        def __init__(self, label, since):
            self.label, self.since = label, since

        def fiscal_pending_since(self):
            return self.since

    class NoQueue:
        label = "sale"

    configs = [
        Queue("verifactu", NOW - 3 * MINUTE),
        NoQueue(),
        Queue("ticketbai", NOW - 9 * MINUTE),
        Queue("other", None),
    ]
    monkeypatch.setattr(visit_readings, "all_live_app_configs", lambda: configs)

    assert visit_readings.fiscal_pending_since({"verifactu", "ticketbai", "sale", "other"}) == NOW - 9 * MINUTE
    assert visit_readings.fiscal_pending_since({"verifactu", "sale"}) == NOW - 3 * MINUTE
    assert visit_readings.fiscal_pending_since({"sale"}) is None


# ── Where they are kept ─────────────────────────────────────────────────────────────────────────────────────────────


def test_every_business_s_reading_is_read_in_one_call_from_the_slot_of_the_list_of_visits():
    readings = {"a": NOTHING, "b": Reading(fiscal_since=NOW, failed_apps=1, creating_since=(NOW,))}
    for key, reading in readings.items():
        visit_readings.keep(key, reading)

    assert visit_readings.kept(["a", "b", "never-visited"]) == readings
    slot = key_slot(cache.make_key(visit_index.KEY).encode())
    assert key_slot(cache.make_key(visit_readings.key("a")).encode()) == slot


def test_a_reading_outlives_the_longest_wait_between_two_visits_then_goes(monkeypatch):
    start = time.time()
    clock = [start]
    monkeypatch.setattr(time, "time", lambda: clock[0])
    visit_readings.keep("a", NOTHING)

    clock[0] = start + hub_visits.CHECK_IDLE.total_seconds() + 60
    assert visit_readings.kept(["a"]) == {"a": NOTHING}

    clock[0] = start + visit_readings.TTL_SECONDS + 1
    assert visit_readings.kept(["a"]) == {}


def test_a_reading_forgotten_is_gone():
    visit_readings.keep("a", NOTHING)
    visit_readings.keep("b", NOTHING)

    visit_readings.forget("a")

    assert visit_readings.kept(["a", "b"]) == {"b": NOTHING}


class Down:
    """A cache whose Valkey does not answer."""

    def __getattr__(self, name):
        def refused(*args, **kwargs):
            raise RedisConnectionError("Error 111 connecting to valkey:6379. Connection refused.")

        return refused


def test_a_cache_that_does_not_answer_is_logged_and_stops_neither_the_visit_nor_the_metrics(monkeypatch, caplog):
    monkeypatch.setattr(visit_readings, "cache", Down())

    with caplog.at_level(logging.ERROR, logger="base.visit_readings"):
        visit_readings.keep("a", NOTHING)
        visit_readings.forget("a")
        found = visit_readings.kept(["a"])

    assert found == {}
    assert [(entry.levelname, entry.exc_info is not None) for entry in caplog.records] == [("ERROR", True)] * 3
