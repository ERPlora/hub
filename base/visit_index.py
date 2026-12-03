"""Which business the worker visits next: every business served by the time of its next visit, one list for every
worker of the platform (``base.hub_visits``).

In AWS the list is one sorted set in Valkey (:class:`ValkeyStore`), under the cache's prefix of the environment (prod
and ``pre`` share the Valkey) and with a hash tag, so its keys fall in one slot of the cluster. A worker takes a
business due by removing it (only the one whose ``ZREM`` removed it visits it) and puts it back at the end of the visit
with its next time, never later than a notice that came meanwhile (``ZADD LT``). Without Valkey (development, the suite)
the list lives in the process's memory (:class:`LocalStore`), with the same behaviour.

It is only an index, made again from the businesses served: each pass of the worker on control adds the businesses
served it lacks as due now (one taken by a worker that died among them) and drops the others. If Valkey does not
answer, the error is logged (``base.worker.visit_index_lost``), the worker goes on with a list in its memory where every
business is due, and tries Valkey again at its next pass on control; when it answers, every business is made due there
(``base.worker.visit_index_back``). The worker never stops for Valkey.

One worker at a time listens for the businesses' notices (:meth:`VisitIndex.ear`, a lease in Valkey): every worker would
hear each notice and each would visit the business again. One worker at a time publishes the metrics
(:meth:`VisitIndex.publishes`, another lease): every worker would send the same figures. Without Valkey, or while it does
not answer, each worker listens and publishes itself.
"""

import datetime as dt
import logging
import os
import secrets
import socket
from collections.abc import Callable, Collection, Mapping

import redis
from django.conf import settings
from django.core.cache import caches
from redis.exceptions import RedisError

logger = logging.getLogger(__name__)

#: The sorted set of the businesses, the lease of the one worker that listens for them and that of the one that publishes
#: the metrics, under the cache's prefix.
KEY = "base.visits:{due}"
EAR_KEY = "base.visits:{due}:ear"
METRICS_KEY = "base.visits:{due}:metrics"
#: How long the list outlives the worker's last write: it is renewed on each.
TTL_SECONDS = 24 * 3600
#: How long a worker keeps a lease without renewing it (it renews it on every tick).
LEASE_SECONDS = 60
VALKEY_BACKEND = "django.core.cache.backends.redis.RedisCache"
EPOCH = dt.datetime(1970, 1, 1, tzinfo=dt.UTC)
MILLISECOND = dt.timedelta(milliseconds=1)


def _ms(at: dt.datetime) -> int:
    """``at`` as whole milliseconds since the epoch: the score of a business in the list."""
    return (at - EPOCH) // MILLISECOND


class LocalStore:
    """The list in this process's memory."""

    def __init__(self, times: Mapping[str, int] | None = None) -> None:
        self._times: dict[str, int] = dict(times or {})

    def keep(self, served: Collection[str], at: int, *, every: bool = False) -> None:
        self._times = {hub: self._times.get(hub, at) for hub in served}
        if every:
            self.lower(dict.fromkeys(served, at))

    def lower(self, times: Mapping[str, int]) -> None:
        for hub, at in times.items():
            self._times[hub] = min(at, self._times.get(hub, at))

    def take(self, at: int) -> str | None:
        due = [(when, hub) for hub, when in self._times.items() if when <= at]
        if not due:
            return None
        _when, hub = min(due)
        del self._times[hub]
        return hub

    def hold(self, lease: str, owner: str) -> bool:
        return True

    def drop(self, lease: str, owner: str) -> None:
        return None


class ValkeyStore:
    """The list in Valkey, shared by every worker: one sorted set of business ids scored by their time in ms, and the
    leases (``ear``, ``metrics``) of the one worker that listens and the one that publishes."""

    def __init__(self, client: redis.Redis, *, key: str, ear_key: str, metrics_key: str) -> None:
        self.client, self.key = client, key
        self.leases = {"ear": ear_key, "metrics": metrics_key}

    def keep(self, served: Collection[str], at: int, *, every: bool = False) -> None:
        """Add the businesses ``served`` it lacks at ``at`` (``every``: and bring each one listed forward to it), drop
        the others and give the list its day again."""
        served = set(served)
        gone = [hub for hub in self.client.zrange(self.key, 0, -1) if hub not in served]
        pipe = self.client.pipeline(transaction=False)
        if served:
            pipe.zadd(self.key, dict.fromkeys(served, at), nx=not every, lt=every)
        if gone:
            pipe.zrem(self.key, *gone)
        pipe.expire(self.key, TTL_SECONDS)
        pipe.execute()

    def lower(self, times: Mapping[str, int]) -> None:
        pipe = self.client.pipeline(transaction=False)
        pipe.zadd(self.key, dict(times), lt=True)
        pipe.expire(self.key, TTL_SECONDS)
        pipe.execute()

    def take(self, at: int) -> str | None:
        while first := self.client.zrange(self.key, "-inf", at, byscore=True, offset=0, num=1):
            if self.client.zrem(self.key, first[0]):
                return first[0]
        return None

    def hold(self, lease: str, owner: str) -> bool:
        key, lease_ms = self.leases[lease], LEASE_SECONDS * 1000
        holder = self.client.get(key)
        if holder is None:
            return bool(self.client.set(key, owner, nx=True, px=lease_ms))
        if holder != owner:
            return False
        self.client.pexpire(key, lease_ms)
        return True

    def drop(self, lease: str, owner: str) -> None:
        key = self.leases[lease]
        if self.client.get(key) == owner:
            self.client.unlink(key)


class VisitIndex:
    """One worker's view of the list: on Valkey when it has one (``remote``), else in its memory."""

    def __init__(self, remote: ValkeyStore | None = None) -> None:
        self.remote = remote
        self._store: LocalStore | ValkeyStore = LocalStore() if remote is None else remote
        self._served: frozenset[str] = frozenset()
        self._owner = f"{socket.gethostname()}:{os.getpid()}:{secrets.token_hex(4)}"
        self._listening = self._publishing = False

    def keep(self, served: Collection[str], now: dt.datetime) -> None:
        """The businesses served now: those it lacks due at ``now``, the others dropped; and Valkey tried again."""
        self._served = frozenset(served)
        at = _ms(now)
        if not self._back(at):
            self._call(lambda store: store.keep(self._served, at))

    def wake(self, hubs: Collection[str], now: dt.datetime) -> None:
        """``hubs`` notified: each due at ``now`` at the latest, also one being visited now."""
        if hubs:
            times = dict.fromkeys(hubs, _ms(now))
            self._call(lambda store: store.lower(times))

    def take(self, now: dt.datetime) -> str | None:
        """A business due at ``now``, this worker's to visit until it puts it back; ``None`` when none is due."""
        return self._call(lambda store: store.take(_ms(now)))

    def put(self, hub: str, at: dt.datetime) -> None:
        """``hub`` visited: its next visit at ``at``, or sooner if a notice came during the visit."""
        self._call(lambda store: store.lower({hub: _ms(at)}))

    def ear(self) -> tuple[bool, bool]:
        """Whether this worker listens for the businesses' notices, and whether it just started to (what was notified
        before is unknown to it: every business is to be visited)."""
        was = self._listening
        self._listening = self._call(lambda store: store.hold("ear", self._owner))
        return self._listening, self._listening and not was

    def publishes(self) -> bool:
        """Whether this worker publishes the metrics: it holds the lease to, or takes it when free."""
        self._publishing = self._call(lambda store: store.hold("metrics", self._owner))
        return self._publishing

    def close(self) -> None:
        """Let another worker listen and publish at once."""
        for lease, held in (("ear", self._listening), ("metrics", self._publishing)):
            if not held:
                continue
            try:
                self._store.drop(lease, self._owner)
            except RedisError as error:
                logger.error("base.worker.visit_index_lost: %s; its lease (%s) runs out on its own.", error, lease)

    def _call[T](self, step: Callable[[LocalStore | ValkeyStore], T]) -> T:
        try:
            return step(self._store)
        except RedisError as error:
            logger.error(
                "base.worker.visit_index_lost: %s; the worker goes on with an index in its memory, every business "
                "due, and tries Valkey again at its next pass on control.",
                error,
            )
            self._store = LocalStore(dict.fromkeys(self._served, 0))
            return step(self._store)

    def _back(self, at: int) -> bool:
        """Whether Valkey, tried again after a failure, answered: then the list there is made again, every business due
        at ``at``, and this worker listens and publishes again only if it gets each lease."""
        if self.remote is None or self._store is self.remote:
            return False
        try:
            self.remote.keep(self._served, at, every=True)
        except RedisError as error:
            logger.error("base.worker.visit_index_lost: %s; still in the worker's memory.", error)
            return False
        self._store, self._listening, self._publishing = self.remote, False, False
        logger.warning("base.worker.visit_index_back: Valkey answers again; every business is due there.")
        return True


def from_settings() -> VisitIndex:
    """The index of this process: on the cache's Valkey (its URL, TLS and timeouts) when the cache is Valkey."""
    cache = settings.CACHES["default"]
    if cache["BACKEND"] != VALKEY_BACKEND:
        return VisitIndex()
    client = redis.Redis.from_url(cache["LOCATION"], decode_responses=True, **cache.get("OPTIONS", {}))
    default = caches["default"]
    return VisitIndex(
        ValkeyStore(
            client,
            key=default.make_key(KEY),
            ear_key=default.make_key(EAR_KEY),
            metrics_key=default.make_key(METRICS_KEY),
        )
    )
