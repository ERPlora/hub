"""The worker's visits to the businesses with a database of their own.

On every tick of the worker (``base.worker``), :meth:`HubVisits.serve` enters the database of each business due
(``use_hub``), one at a time and for ``HUB_PASS_SECONDS`` at most. Which business is due, and when, is a list shared by
every worker of the platform (``base.visit_index``: in Valkey, or in the process's memory without it), so several
workers share the businesses out: a worker takes a business due from the list, and no other gets it until the visit ends
and puts it back with its next time:

- the next run of a task of one of its apps that are on, or the next try of a delivery (``base.queries.due_work``, read
  when the visit ends); a task that runs on demand has none while its app has nothing for it to do, so it wakes nobody,
  and one that keeps to the business's use (``scheduler.paced_by_use``) wakes it only while it is active (used in the
  last ``ACTIVE_WINDOW``);
- or its check: ``CHECK_IN_USE`` after the visit while the business is in use (someone had activity there in the last
  ``IN_USE_WINDOW``: ``services.activation.hubs_seen_since``), ``CHECK_IDLE`` if not. It finds what a lost notice did
  not say, which only shows while someone works there.

A notice wakes the worker (``worker.rest``) and brings a business forward to now, also while it is being visited: an operation of the business committed
(``live.outbox.notify`` after its COMMIT), heard on the LISTEN of the one worker that listens for the businesses
(``base.hub_listener``, shared with control's steps: ``base.control_pace.Ear``; who listens, ``VisitIndex.ear``). A
LISTEN made again, or a worker that starts to listen, brings every business forward; a pass on control that finds a
business in use again brings it forward too (its first notice may have been lost). Which businesses are served the
worker reads on control at its passes there (``look``, ``base.control_pace``; ready ones and those that left but keep
their database, whose records still to send must reach the AEAT; never one being made, dropped, moved or restored:
``base.services.provisioning.hubs_to_serve``); a business newly served is due at once.

A visit writes the business's schedule the first time in the process (``scheduler.sync``), takes its new events
(``relay.take``), runs its deliveries due (``relay.deliver_due``) and its tasks due, those of its apps that are on, on
its own scope and as the system (``scheduler.run_due``: a task of an app off is not even claimed), and, at the sweep's
pace (``SWEEP_ACTIVE`` for a business used in the last ``ACTIVE_WINDOW``, else ``SWEEP_ALL``), rings again a ready
business with apps still to set up whose ring was lost. Last, before it reads what comes next, it works out again when
each task on demand of its apps that are on has work (``scheduler.refresh``): what the business did since, whose notice
brought the visit, may have left some. In that same transaction it reads what the worker's metrics need of the business
(``base.visit_readings``: its fiscal records still to send, its apps stuck turning on) and keeps it in the cache, so the
metrics never enter its database. While a turn of the agent waits there for a free thread, the visit hands it out again
and the next one comes in seconds (``base.agent_waits``). Every claim is ``SKIP LOCKED`` and marked in its own transaction, so two workers in
one business at once (a business taken again by a worker that missed it from the list) never deliver nor run the same
thing twice. A visit that left events for later comes back at the next pass; one that fails is logged, comes back after
``RETRY`` and forgets the business's reading; its connections are released either way.
"""

import datetime as dt
import logging
import time

from django.db import close_old_connections
from live.context import Scope
from live.operations import atomic

from base import agent_waits, apps_on, queries, relay, scheduler, services, visit_index, visit_readings
from base.hub_listener import Listener
from base.queries.due_work import DueWork
from base.tenancy.connections import close_hub_aliases
from base.tenancy.context import use_control, use_hub
from control.models.hubs import Hub

logger = logging.getLogger(__name__)

#: How long the visits of a pass may go on; the next pass goes on with the businesses still due.
HUB_PASS_SECONDS = 3.0
#: The longest a business goes without a visit: a minute while it is in use (someone had activity there in the last
#: ``IN_USE_WINDOW``, which the meter notes once a minute while they work), an hour if not.
CHECK_IN_USE = dt.timedelta(minutes=1)
CHECK_IDLE = dt.timedelta(hours=1)
IN_USE_WINDOW = dt.timedelta(hours=1)
#: How often a visit looks into a business for apps to set up whose ring was lost (between a COMMIT and its ring, or
#: ended by another pass): an active one (used in the last ``ACTIVE_WINDOW``) every 10 minutes, any other once a day.
SWEEP_ACTIVE = dt.timedelta(minutes=10)
SWEEP_ALL = dt.timedelta(days=1)
ACTIVE_WINDOW = dt.timedelta(days=7)
#: How long after a pass's ``now`` a business comes back "at the next pass": never in the pass that put it back.
NEXT_PASS = dt.timedelta(milliseconds=1)
#: How long a business whose visit failed waits for its retry, unless a notice of its own comes first: the notices of the
#: others bring passes a moment apart, and one whose database is down would take each of them.
RETRY = dt.timedelta(seconds=5)


def _next_visit(due: DueWork, now: dt.datetime, *, in_use: bool, active: bool) -> dt.datetime:
    """When a business visited at ``now`` is due again: its next task or delivery, or its check if that comes first;
    at the next pass when one of them is already due (more than a visit runs). A task that keeps to the business's use
    counts only while it is active (used in the last ``ACTIVE_WINDOW``): otherwise it runs at the check."""
    check = now + (CHECK_IN_USE if in_use else CHECK_IDLE)
    paced = due.paced_at if active else None
    first = min(at for at in (due.task_at, due.delivery_at, paced, check) if at is not None)
    return max(first, now + NEXT_PASS)


def _in_use_now(seen: dict[str, dt.datetime | None], now: dt.datetime) -> frozenset[str]:
    """The businesses someone had activity in during the last ``IN_USE_WINDOW`` before ``now``."""
    return frozenset(slug for slug, last in seen.items() if last is not None and last > now - IN_USE_WINDOW)


class HubVisits:
    """The visits of one worker process: its LISTEN on the businesses' channels and its view of the list of visits."""

    def __init__(self, listener: Listener | None = None, *, index: visit_index.VisitIndex | None = None) -> None:
        self._ear = Listener() if listener is None else listener
        self._index = visit_index.from_settings() if index is None else index
        self._hubs: dict[str, Hub] | None = None
        self._active: frozenset[str] = frozenset()
        self._in_use: frozenset[str] = frozenset()
        self._synced: set = set()
        self._swept: dict = {}

    def serve(self, now: dt.datetime, *, look: bool = True) -> None:
        """Visit, at ``now``, the businesses due; ``look``: read again on control which are served, else the ones read
        last. A failure to read them is logged and the next tick tries again."""
        if (look or self._hubs is None) and not self._read(now):
            return
        self._hear(now)
        started = time.monotonic()
        while (key := self._index.take(now)) is not None:
            hub = self._hubs.get(key)
            if hub is None:
                continue  # served by another worker's list, not this one's yet: the next look of either puts it back
            self._index.put(key, self._visit(hub, now))
            if time.monotonic() - started > HUB_PASS_SECONDS:
                break

    def publishes_metrics(self) -> bool:
        """Whether this worker is the one of the platform that publishes the metrics (``VisitIndex.publishes``)."""
        return self._index.publishes()

    def close(self) -> None:
        self._index.close()
        self._ear.close()

    def _read(self, now: dt.datetime) -> bool:
        try:
            with use_control():
                hubs = services.provisioning.hubs_to_serve(now)
                seen = services.activation.hubs_seen_since((now - ACTIVE_WINDOW).date()) if hubs else {}
        except Exception:
            logger.exception("worker: the hubs to serve could not be read; the next tick tries again.")
            close_old_connections()
            return False
        in_use = _in_use_now(seen, now)
        first, back = self._hubs is None, in_use - self._in_use
        self._hubs, self._active, self._in_use = {str(hub.pk): hub for hub in hubs}, frozenset(seen), in_use
        self._index.keep(self._hubs.keys(), now)
        if not first:  # one someone started to use again may be waiting for its hour, its first notice lost
            self._index.wake([key for key, hub in self._hubs.items() if hub.slug in back], now)
        return True

    def _hear(self, now: dt.datetime) -> None:
        listening, started = self._index.ear()
        channels = {Scope("host", hub.slug).channel: key for key, hub in self._hubs.items()} if listening else {}
        heard = self._ear.heard(channels)
        every = heard is None or started
        self._index.wake(list(channels.values()) if every else [channels[channel] for channel in heard], now)

    def _visit(self, hub: Hub, now: dt.datetime) -> dt.datetime:
        """Visit ``hub``; when it is due again."""
        try:
            with use_hub(hub):
                return self._work(hub, now)
        except Exception:
            logger.exception("worker: the hub %s failed; the next tick tries it again.", hub.slug)
            visit_readings.forget(str(hub.pk))
            return now + RETRY
        finally:
            close_hub_aliases(hub)
            close_old_connections()

    def _work(self, hub: Hub, now: dt.datetime) -> dt.datetime:
        scope = Scope("host", hub.slug)
        if hub.pk not in self._synced:
            scheduler.sync(now)
            self._synced.add(hub.pk)
        apps = apps_on.active_apps(scope)
        taken = relay.take(now)
        relay.deliver_due(now)
        scheduler.run_due(now, scope=scope, active=apps)
        self._sweep(hub, now)
        with atomic():  # one transaction: the tasks on demand moved, then what comes next and the metrics' reading
            scheduler.refresh(now, scope=scope, active=apps)
            due = queries.due_work.next_due(apps, paced=scheduler.paced_by_use())
            reading = visit_readings.read(hub.slug, apps)
        visit_readings.keep(str(hub.pk), reading)
        if taken >= relay.TAKE_PER_TICK:
            return now + NEXT_PASS  # more may be waiting: the next pass takes them
        then = _next_visit(due, now, in_use=hub.slug in self._in_use, active=hub.slug in self._active)
        if reading is None or reading.agent_since is None:
            return then
        agent_waits.hand_out(scope, apps)
        return min(then, now + agent_waits.AGAIN)

    def _sweep(self, hub: Hub, now: dt.datetime) -> None:
        """At the sweep's pace, ring again a ready business with apps still to set up (a ring lost)."""
        last, pace = self._swept.get(hub.pk), SWEEP_ACTIVE if hub.slug in self._active else SWEEP_ALL
        if hub.status != Hub.Status.READY or (last is not None and now - last < pace):
            return
        self._swept[hub.pk] = now
        pending = queries.apps.activation_next_at(hub.slug)
        if pending is not None:
            services.activation.ring_activations(hub, pending)
