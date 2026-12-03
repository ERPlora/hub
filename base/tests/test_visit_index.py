"""The list of the businesses the worker serves and when each is next visited (``base.visit_index``).

Every worker of the platform shares it on Valkey (one sorted set), so they split the businesses among them: one takes a
business due and no other gets it until it is put back with its next time. Without Valkey it lives in the process's
memory. Valkey stands in as ``base.tests.valkey_double.FakeValkey``; no database.
"""

import datetime as dt
import logging

import pytest
from redis.crc import key_slot

from base import visit_index
from base.tests.valkey_double import FakeValkey
from base.visit_index import ValkeyStore, VisitIndex

NOW = dt.datetime(2026, 11, 19, 10, 0, 40, tzinfo=dt.UTC)
SECOND = dt.timedelta(seconds=1)
HOUR = dt.timedelta(hours=1)
KEY = "hub:1:base.visits:{due}"
EAR = "hub:1:base.visits:{due}:ear"
METRICS = "hub:1:base.visits:{due}:metrics"


class Clock:
    def __init__(self) -> None:
        self.seconds = 1000.0

    def __call__(self) -> float:
        return self.seconds


@pytest.fixture
def valkey() -> FakeValkey:
    return FakeValkey(clock=Clock())


def worker(valkey: FakeValkey) -> VisitIndex:
    """A worker's index on the Valkey every worker shares."""
    return VisitIndex(ValkeyStore(valkey, key=KEY, ear_key=EAR, metrics_key=METRICS))


@pytest.fixture(params=["valkey", "memory"])
def index(request, valkey) -> VisitIndex:
    """One worker's index, on Valkey or, without it, in the process's memory: both behave the same."""
    return worker(valkey) if request.param == "valkey" else VisitIndex()


def taken_all(index: VisitIndex, now: dt.datetime) -> list[str]:
    taken = []
    while (hub := index.take(now)) is not None:
        taken.append(hub)
    return taken


# ── Taking a business ─────────────────────────────────────────────────────────────────────────────────────────────


def test_a_business_due_is_taken_by_one_worker_only(valkey):
    first, second = worker(valkey), worker(valkey)
    first.keep(["a"], NOW)

    assert first.take(NOW) == "a"
    assert second.take(NOW) is None


def test_a_business_another_worker_took_first_is_left_to_it_and_the_next_one_due_taken(valkey):
    """Both read the same first business due; the one whose ``ZREM`` removes it visits it, the other goes on."""
    index = worker(valkey)
    index.keep(["a", "b"], NOW)
    read = valkey.zrange

    def another_worker_removes_it_first(name, start, end, **kwargs):
        found = read(name, start, end, **kwargs)
        if found == ["a"] and "a" in valkey.sets.get(KEY, {}):
            valkey.zrem(KEY, "a")
        return found

    valkey.zrange = another_worker_removes_it_first

    assert index.take(NOW) == "b"
    assert index.take(NOW) is None


def test_the_business_that_waited_longest_is_taken_first(index):
    index.keep(["a", "b", "c"], NOW)
    assert taken_all(index, NOW) == ["a", "b", "c"]
    index.put("a", NOW + 2 * SECOND)
    index.put("b", NOW + SECOND)
    index.put("c", NOW + 3 * SECOND)

    assert taken_all(index, NOW + 3 * SECOND) == ["b", "a", "c"]


def test_a_business_put_back_is_not_taken_before_its_time(index):
    index.keep(["a"], NOW)
    assert index.take(NOW) == "a"

    index.put("a", NOW + HOUR)

    assert index.take(NOW + HOUR - SECOND) is None
    assert index.take(NOW + HOUR) == "a"


def test_a_notice_heard_during_a_visit_is_not_pushed_back_by_its_end(index):
    index.keep(["a"], NOW)
    assert index.take(NOW) == "a"

    index.wake(["a"], NOW + SECOND)  # its business committed something while it was visited
    index.put("a", NOW + HOUR)

    assert index.take(NOW + 2 * SECOND) == "a"


def test_a_notice_brings_a_business_forward_and_never_back(index):
    index.keep(["a", "b"], NOW)
    assert taken_all(index, NOW) == ["a", "b"]
    index.put("a", NOW + HOUR)
    index.put("b", NOW + SECOND)

    index.wake(["a", "b"], NOW + 2 * SECOND)

    assert taken_all(index, NOW + 2 * SECOND) == ["b", "a"]


def test_a_wake_of_nobody_sends_nothing(valkey, caplog):
    index = worker(valkey)
    valkey.down = True

    index.wake([], NOW)

    assert caplog.records == []


# ── The businesses served ─────────────────────────────────────────────────────────────────────────────────────────


def test_a_business_newly_served_is_due_at_once_and_one_already_listed_keeps_its_time(index):
    index.keep(["a"], NOW)
    index.take(NOW)
    index.put("a", NOW + HOUR)

    index.keep(["a", "b"], NOW + SECOND)

    assert taken_all(index, NOW + SECOND) == ["b"]


def test_a_business_no_longer_served_leaves_the_index(index):
    index.keep(["a", "b"], NOW)

    index.keep(["b"], NOW + SECOND)

    assert taken_all(index, NOW + SECOND) == ["b"]
    assert index.take(NOW + HOUR) is None


def test_a_business_taken_by_a_worker_that_died_comes_back_with_the_next_pass_of_any_worker(valkey):
    dead, alive = worker(valkey), worker(valkey)
    dead.keep(["a"], NOW)
    assert dead.take(NOW) == "a"  # and never puts it back
    assert alive.take(NOW + SECOND) is None

    alive.keep(["a"], NOW + 60 * SECOND)

    assert alive.take(NOW + 60 * SECOND) == "a"


def test_the_index_and_the_ear_expire_on_their_own(valkey):
    index = worker(valkey)
    index.keep(["a"], NOW)
    index.ear()

    assert valkey.ttl(KEY) == 24 * 3600
    assert 0 < valkey.ttl(EAR) <= 60
    valkey.expire(KEY, 1)
    index.put("a", NOW + HOUR)
    assert valkey.ttl(KEY) == 24 * 3600  # every write gives it its day again


# ── Who listens for the businesses' notices ──────────────────────────────────────────────────────────────────────


def test_one_worker_at_a_time_listens_for_the_businesses(valkey):
    first, second = worker(valkey), worker(valkey)

    assert first.ear() == (True, True)
    assert second.ear() == (False, False)
    assert first.ear() == (True, False)

    first.close()

    assert second.ear() == (True, True)


def test_a_listener_that_stops_renewing_is_replaced_once_its_lease_runs_out(valkey):
    first, second = worker(valkey), worker(valkey)
    assert first.ear() == (True, True)

    valkey.clock.seconds += visit_index.LEASE_SECONDS - 1
    assert second.ear() == (False, False)
    valkey.clock.seconds += 1

    assert second.ear() == (True, True)
    assert first.ear() == (False, False)


def test_without_valkey_the_worker_always_listens():
    index = VisitIndex()

    assert index.ear() == (True, True)
    assert index.ear() == (True, False)


# ── Who publishes the metrics ─────────────────────────────────────────────────────────────────────────────────────


def test_one_worker_at_a_time_publishes_the_metrics_and_another_once_its_lease_runs_out(valkey):
    first, second = worker(valkey), worker(valkey)
    assert (first.publishes(), second.publishes(), first.publishes()) == (True, False, True)

    valkey.clock.seconds += visit_index.LEASE_SECONDS

    assert (second.publishes(), first.publishes()) == (True, False)
    assert 0 < valkey.ttl(METRICS) <= 60


def test_a_worker_that_stops_lets_another_publish_at_once(valkey):
    first, second = worker(valkey), worker(valkey)
    assert first.publishes() is True

    first.close()

    assert second.publishes() is True


def test_without_valkey_or_while_it_does_not_answer_every_worker_publishes(valkey):
    """Never a minute without metrics: the alarms count missing data as breaching."""
    first, second = worker(valkey), worker(valkey)
    assert (VisitIndex().publishes(), first.publishes(), second.publishes()) == (True, True, False)
    valkey.down = True

    assert second.publishes() is True


# ── Valkey that does not answer ───────────────────────────────────────────────────────────────────────────────────


def test_when_valkey_fails_the_index_moves_to_the_process_says_so_and_every_business_is_due(valkey, caplog):
    index = worker(valkey)
    index.keep(["a", "b"], NOW)
    assert taken_all(index, NOW) == ["a", "b"]
    index.put("a", NOW + HOUR)
    index.put("b", NOW + HOUR)
    valkey.down = True

    with caplog.at_level(logging.ERROR, logger="base.visit_index"):
        taken = taken_all(index, NOW + SECOND)

    assert taken == ["a", "b"]
    assert [record.levelno for record in caplog.records] == [logging.ERROR]
    assert caplog.records[0].getMessage().startswith("base.worker.visit_index_lost")


def test_while_valkey_does_not_answer_every_worker_listens_for_every_business(valkey):
    """Each worker keeps its own index then, so each must hear every notice itself."""
    first, second = worker(valkey), worker(valkey)
    assert first.ear() == (True, True)
    assert second.ear() == (False, False)
    valkey.down = True

    assert second.ear() == (True, True)
    assert second.ear() == (True, False)


def test_once_valkey_answers_again_the_index_is_made_again_with_every_business_due(valkey, caplog):
    index = worker(valkey)
    index.keep(["a", "b"], NOW)
    valkey.down = True
    assert taken_all(index, NOW) == ["a", "b"]
    index.put("a", NOW + HOUR)
    index.put("b", NOW + HOUR)
    valkey.down = False
    valkey.flushall()  # it came back empty

    with caplog.at_level(logging.INFO, logger="base.visit_index"):
        index.keep(["a", "b"], NOW + 60 * SECOND)

    assert sorted(valkey.zrange(KEY, 0, -1)) == ["a", "b"]
    assert valkey.ttl(KEY) == 24 * 3600
    assert taken_all(worker(valkey), NOW + 60 * SECOND) == ["a", "b"]
    assert "base.worker.visit_index_back" in caplog.text


def test_a_valkey_still_down_at_the_next_pass_is_said_again_and_the_process_index_kept(valkey, caplog):
    index = worker(valkey)
    index.keep(["a"], NOW)
    valkey.down = True
    assert index.take(NOW) == "a"
    index.put("a", NOW + HOUR)
    caplog.clear()

    with caplog.at_level(logging.ERROR, logger="base.visit_index"):
        index.keep(["a"], NOW + 60 * SECOND)

    assert "base.worker.visit_index_lost" in caplog.text
    assert index.take(NOW + 60 * SECOND) is None
    assert index.take(NOW + HOUR) == "a"


def test_the_ear_is_let_go_quietly_when_valkey_does_not_answer_on_the_way_out(valkey, caplog):
    index = worker(valkey)
    assert index.ear() == (True, True)
    valkey.down = True

    index.close()

    assert "base.worker.visit_index_lost" in caplog.text


# ── Where it lives ────────────────────────────────────────────────────────────────────────────────────────────────


def test_with_valkey_the_index_is_one_key_of_the_environment_in_one_slot(settings):
    settings.CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": "rediss://valkey.example:6379",
            "KEY_PREFIX": "pre-hub",
            "OPTIONS": {"socket_connect_timeout": 2, "socket_timeout": 2},
        }
    }

    store = visit_index.from_settings().remote

    assert store is not None
    assert store.key == "pre-hub:1:base.visits:{due}"
    slots = {key_slot(key.encode()) for key in (store.key, store.leases["ear"], store.leases["metrics"])}
    assert len(slots) == 1
    pool = store.client.connection_pool
    assert pool.connection_kwargs["socket_timeout"] == 2 and pool.connection_kwargs["socket_connect_timeout"] == 2
    assert pool.connection_kwargs["host"] == "valkey.example"


def test_without_valkey_the_index_is_the_process_s():
    assert visit_index.from_settings().remote is None
