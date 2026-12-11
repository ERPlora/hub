"""What /healthz reads of the control database's pool: whether it has gone too long unable to lend a connection.

Only the pool's own figures (``ConnectionPool.get_stats()``), never the database: an idle pool or a busy one that still
lends is fine, and only one with no free connection that has lent none for ``STARVED_AFTER_SECONDS`` is starved.
"""

import pytest
from django.db import DEFAULT_DB_ALIAS, connections
from psycopg.conninfo import make_conninfo
from psycopg_pool import ConnectionPool

from base import control_pool
from base.control_pool import STARVED_AFTER_SECONDS, PoolWatch


def stats(*, requested: int, failed: int = 0, waiting: int = 0, free: int = 0, size: int = 8) -> dict[str, int]:
    """The figures of ``ConnectionPool.get_stats()`` the watch reads: a counter at zero is missing, as there."""
    counters = {"requests_num": requested, "requests_errors": failed}
    return {
        **{name: value for name, value in counters.items() if value},
        "requests_waiting": waiting,
        "pool_available": free,
        "pool_size": size,
        "pool_max": 8,
    }


def test_the_threshold_is_longer_than_an_aurora_failover():
    # An Aurora failover leaves every process without the database for about a minute at once: it must never
    # drain every target.
    assert STARVED_AFTER_SECONDS >= 180


def test_a_pool_that_has_lent_nothing_for_the_threshold_with_none_free_is_starved():
    watch = PoolWatch()
    assert watch.starved(stats(requested=100, failed=10, waiting=2), now=0) is False
    # Every request since then waited and failed: nothing lent, nothing free.
    assert watch.starved(stats(requested=160, failed=67, waiting=5), now=STARVED_AFTER_SECONDS - 1) is False
    assert watch.starved(stats(requested=170, failed=78, waiting=4), now=STARVED_AFTER_SECONDS) is True


def test_a_short_outage_is_not_starvation():
    """A failover: nothing lent for a minute, then the pool lends again."""
    watch = PoolWatch()
    watch.starved(stats(requested=100, failed=0), now=0)
    assert watch.starved(stats(requested=140, failed=38, waiting=2), now=60) is False
    assert watch.starved(stats(requested=150, failed=38, waiting=0, free=1), now=70) is False
    assert watch.starved(stats(requested=150, failed=38), now=70 + STARVED_AFTER_SECONDS - 1) is False


def test_an_idle_pool_with_a_free_connection_is_never_starved():
    watch = PoolWatch()
    watch.starved(stats(requested=5, free=1), now=0)
    assert watch.starved(stats(requested=5, free=1), now=10 * STARVED_AFTER_SECONDS) is False


def test_a_quiet_pool_with_room_for_one_more_connection_is_not_starved():
    """One long request keeps the pool's only connection and nobody else asks: the pool would open another."""
    watch = PoolWatch()
    watch.starved(stats(requested=5, size=1), now=0)
    assert watch.starved(stats(requested=5, size=1), now=10 * STARVED_AFTER_SECONDS) is False


def test_a_busy_pool_that_still_lends_is_not_starved():
    """A slow database: every connection in use at each look, some requests time out, but the pool still lends."""
    watch = PoolWatch()
    requested, failed = 100, 0
    for step in range(1, 11):
        requested += 30
        failed += 5
        now = step * STARVED_AFTER_SECONDS / 2
        assert watch.starved(stats(requested=requested, failed=failed, waiting=3), now=now) is False


def test_requests_still_waiting_are_not_counted_as_lent():
    watch = PoolWatch()
    watch.starved(stats(requested=100, failed=10), now=0)
    # Six more asked and are all still waiting: none of them got a connection.
    assert watch.starved(stats(requested=106, failed=10, waiting=6), now=STARVED_AFTER_SECONDS) is True


def test_a_starved_pool_recovers_as_soon_as_it_lends_again():
    watch = PoolWatch()
    watch.starved(stats(requested=100, failed=10), now=0)
    assert watch.starved(stats(requested=150, failed=60), now=STARVED_AFTER_SECONDS) is True
    assert watch.starved(stats(requested=152, failed=60), now=STARVED_AFTER_SECONDS + 1) is False


@pytest.mark.django_db
def test_a_real_pool_is_starved_only_once_it_cannot_open_another_connection():
    """With psycopg's own figures: one connection kept and room for a second is fine; both kept is starved."""
    params = connections[DEFAULT_DB_ALIAS].get_connection_params()
    conninfo = make_conninfo(**{key: params[key] for key in ("dbname", "user", "password", "host", "port")})
    watch = PoolWatch()
    with ConnectionPool(conninfo, min_size=1, max_size=2) as pool:
        pool.wait()
        kept = [pool.getconn()]
        try:
            assert pool.get_stats()["pool_available"] == 0
            watch.starved(pool.get_stats(), now=0)
            assert watch.starved(pool.get_stats(), now=STARVED_AFTER_SECONDS) is False

            kept.append(pool.getconn())
            watch.starved(pool.get_stats(), now=STARVED_AFTER_SECONDS)
            assert watch.starved(pool.get_stats(), now=2 * STARVED_AFTER_SECONDS) is True
        finally:
            for conn in kept:
                pool.putconn(conn)


@pytest.mark.django_db
def test_the_process_reads_its_control_pool_without_a_query(django_assert_num_queries):
    pool = control_pool.existing_pool(connections[DEFAULT_DB_ALIAS])
    with django_assert_num_queries(0, connection=connections[DEFAULT_DB_ALIAS]):
        assert control_pool.starved(pool) is False


def test_no_pool_yet_or_a_closed_one_is_not_starved():
    class ClosedPool:
        closed = True

    assert (control_pool.starved(None), control_pool.starved(ClosedPool())) == (False, False)
