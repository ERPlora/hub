"""The control database's connection pool as ``/healthz`` sees it: can this process still get a connection?

A process whose pool has no free connection and has lent none for ``STARVED_AFTER_SECONDS`` cannot serve anything,
since every request first reads its business on control; ``/healthz`` then answers 503, and the load balancer and the
container replace the process. Only the pool's own figures are read (``ConnectionPool.get_stats()``), never the
database: an idle pool keeps a free connection, and a busy or slow one still lends.

The threshold is longer than an Aurora failover, which leaves every process without the database for about a minute
at once: that must never drain every target. The pool does not say when it last lent a connection, so each look
remembers what the previous one saw; the load balancer and the container look every 15 seconds.
"""

import threading
from collections.abc import Mapping
from time import monotonic

#: Seconds with no free connection and none lent before the process calls itself starved.
STARVED_AFTER_SECONDS = 300.0


def existing_pool(wrapper):
    """The pool of ``wrapper``'s alias if one was made, else ``None``: never makes one.

    Django makes it the first time ``wrapper.pool`` is read, on the database's name of that moment, and keeps it when
    ``create_test_db`` renames the alias to the test database. Read after the first test of an xdist worker that had no
    database, that name was the developer's, and the whole worker, its ``migrate`` included, read and wrote the
    developer's database (hub#1332)."""
    return type(wrapper)._connection_pools.get(wrapper.alias)


class PoolWatch:
    """What the last look at a pool saw: how many connections it had lent, and when it last lent one or had one free."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._lent: int | None = None
        self._moved_at = 0.0

    def starved(self, stats: Mapping[str, int], now: float) -> bool:
        # Requests that neither failed nor still wait got a connection. It only changes when the pool lends one, or
        # when the pool is a new one with its counters at zero.
        lent = stats.get("requests_num", 0) - stats.get("requests_errors", 0) - stats.get("requests_waiting", 0)
        with self._lock:
            if lent != self._lent or stats.get("pool_available", 0) > 0:
                self._moved_at = now
            self._lent = lent
            return now - self._moved_at >= STARVED_AFTER_SECONDS


_watch = PoolWatch()


def starved(pool) -> bool:
    """Whether this process's control pool (``existing_pool``) has been unable to lend a connection for
    ``STARVED_AFTER_SECONDS``."""
    if pool is None or pool.closed:
        return False
    return _watch.starved(pool.get_stats(), monotonic())
