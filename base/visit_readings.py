"""What a visit to a business reads there for the worker's metrics (``base.metrics``), kept out of Postgres.

At the end of each visit (``base.hub_visits``), in the transaction that reads what comes next, the worker reads in the
business's own database since when its oldest fiscal record waits to reach the tax authority, which of its apps
failed turning on or are still making their tables, and since when the oldest turn of the agent waits. It keeps that in the cache (Valkey in AWS; the machine's disk or the
process's memory without it), one key per business with the hash tag of the list of visits (``base.visit_index``), so
the metrics read every business's in one ``get_many`` from one slot of the cluster and never enter a business's
database. A reading lasts ``TTL_SECONDS``, longer than a business ever goes without a visit; a visit that fails, or a
reading that fails (the visit goes on), forgets it, so the metrics count that business as unread until a visit reads it
again.

A reading is only a copy of what the business's database said at its last visit. It stays true until something changes
there, and what changes there brings a visit: an operation's notice, or a task with a time (VeriFactu's queue runs in a
visit at the first minute a record still to send is due). A cache that does not answer is logged and never stops a visit
nor the metrics: what it could not give is unread.
"""

import datetime as dt
import logging
from collections.abc import Collection
from dataclasses import dataclass

from django.core.cache import cache
from live.meta import all_live_app_configs
from live.operations import atomic

from base import activation, agent_waits, queries

logger = logging.getLogger(__name__)

#: The key of a business's reading, after the business's id; the same hash tag as the list of visits.
KEY = "base.visits:{due}:reading:"
#: Two hours: a business nobody uses is visited once an hour.
TTL_SECONDS = 2 * 3600


@dataclass(frozen=True)
class Reading:
    """What the metrics need of one business: since when its oldest fiscal record still to send waits (``None``: none
    waits), how many of its apps failed turning on, and since when each one still making its tables was asked for."""

    fiscal_since: dt.datetime | None
    failed_apps: int
    creating_since: tuple[dt.datetime, ...]
    #: Since when the oldest turn of the agent nobody has begun waits (``base.agent_waits``).
    agent_since: dt.datetime | None = None

    def stuck_apps(self, now: dt.datetime) -> int:
        """How many of its apps are stuck turning on at ``now``: those that failed (an error the business already sees)
        and those making their tables for more than ``activation.STUCK_AFTER``."""
        return self.failed_apps + sum(1 for since in self.creating_since if since < now - activation.STUCK_AFTER)


def key(hub: str) -> str:
    """The cache key of the reading of the business ``hub`` (its id, as the list of visits names it)."""
    return f"{KEY}{hub}"


def fiscal_pending_since(apps_on: Collection[str]) -> dt.datetime | None:
    """Since when the oldest fiscal record of the database of the active context waits, asked to every app in
    ``apps_on`` that keeps a fiscal queue (``fiscal_pending_since`` on its ``LiveAppConfig``; an app that is off may
    have no tables there); ``None`` when none waits."""
    found = []
    for config in all_live_app_configs():
        ask = getattr(config, "fiscal_pending_since", None)
        if ask is None or config.label not in apps_on:
            continue
        since = ask()
        if since is not None:
            found.append(since)
    return min(found, default=None)


def read(host: str, apps_on: Collection[str]) -> Reading | None:
    """The reading of ``host``'s business, in its own database (the active context), with the apps it has on; ``None``
    when it could not be read (logged): the visit goes on, its transaction untouched."""
    try:
        with atomic():  # a savepoint: what fails here never aborts the visit's transaction
            failed, creating = queries.apps.activations_turning_on(host)
            return Reading(fiscal_pending_since(apps_on), failed, creating, agent_waits.since(apps_on))
    except Exception:
        logger.exception("worker: the reading of the hub %s could not be read; the metrics count it unread.", host)
        return None


def keep(hub: str, reading: Reading | None) -> None:
    """Keep ``reading`` as the business ``hub``'s last one; ``None`` (it could not be read) forgets the last one."""
    if reading is None:
        forget(hub)
        return
    try:
        cache.set(key(hub), reading, TTL_SECONDS)
    except Exception:
        logger.exception("worker: the reading of the hub with id %s was not kept; the metrics count it unread.", hub)


def forget(hub: str) -> None:
    """Forget the business ``hub``'s reading: its visit failed, and what it read before may no longer be true."""
    try:
        cache.delete(key(hub))
    except Exception:
        logger.exception("worker: the reading of the hub with id %s was not forgotten; it runs out on its own.", hub)


def kept(hubs: Collection[str]) -> dict[str, Reading]:
    """The readings kept of the businesses ``hubs``, by id, read at once; none when the cache does not answer."""
    try:
        found = cache.get_many([key(hub) for hub in hubs])
    except Exception:
        logger.exception("worker: the readings of the hubs could not be read; the metrics count every hub unread.")
        return {}
    return {name.removeprefix(KEY): reading for name, reading in found.items()}
