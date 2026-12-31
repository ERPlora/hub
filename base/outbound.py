"""Slow I/O after the COMMIT, off the loop that committed.

The worker relays the outbox of every hub and runs the scheduled tasks in one loop, one transaction each, and Django
runs what a transaction leaves for after its COMMIT right there, in that loop: a reaction that calls another system (a
«Call another system» step, up to 30 s; «Ask the assistant», minutes) would hold every other delivery, of every hub,
until it answered, and a call the tick sent again would hold the scheduled tasks. ``after_commit(fn, *args)`` is the one
way an app makes such I/O: after the COMMIT of the running operation (never after a rollback), ``fn(*args)`` goes to a
few threads of the process's own, in the database context of the operation that asked (its ``use_hub``, or
``use_control``), and the loop goes on at once: a hub's database holds its own rows only, so a job never reaches another
hub's (hub#1053).

- **Recovered by its app**: a job may be lost (its queue is full, the worker stops, the process dies), so ``fn`` is
  only work its app finds again by itself: a claim with a lease, and a sweep that sends again what nobody claimed or
  whose lease ran out (``flow.run.claim_call``: every attempt with the same idempotency key). The relay's «exactly
  once» stays the relay's: a delivery and its mark commit together; what the reaction leaves here is a job of its own.
- **Bounded**: ``THREADS`` jobs at once and ``QUEUED`` waiting; past that a job is dropped with a warning. The same
  ``fn`` with the same arguments already waiting is not queued twice (a sweep sends again, every minute, what still
  waits); one that already runs may be (the next step of its run may need it: its claim says whether it goes).
- **A share** (``Lane``): the jobs of a lane take at most its threads, never the last one, and the rest of them wait
  apart, so slow work that comes in bursts (the agent's turns) never leaves the others without a thread.
- **Connections**: a job's thread gives its connections back when the job ends, and ``release()`` gives them back
  before the job waits on the network: no thread idles holding one (``close_old_connections``, as the loop does: every
  alias has ``CONN_MAX_AGE`` 0; the loop's and these fit in the default alias's pool of 8, ``config/settings/backends.py``).
- **Stop**: ``stop(grace)``, the worker on its way out (SIGTERM on a deploy): what waits is dropped; what runs gets
  ``grace`` seconds, and what still runs then is left behind (daemon threads end with the process): its lease sends
  it again.
- **Failures**: a job that raises is logged with its traceback, its function and its arguments (ids, never a
  secret), and the others go on.
- **Keeping the answer**: what a job brings back from the network is only in its memory. ``insist(fn, *args)`` keeps it:
  it tries again for a while when the business's database is busy or cut just then, without asking the other system again.
- **Reading apart**: ``apart(fn, *args)`` is the other way round, for an operation that waits on the network with no
  database of its own (``database=False``): it runs ``fn`` now, in a thread of its own in the operation's database
  context, waits for it and gives its connection back, so the rows the operation needs are read before the wait and
  nothing of the read stays open while it waits.

The tests run each job at once, in the thread that committed (``conftest.py``): a test's transaction is invisible to
another thread's connection. A test marked ``outbound_threads`` gets the real pool.
"""

import contextvars
import logging
import queue
import threading
import time
from collections import deque
from collections.abc import Callable, Hashable
from dataclasses import dataclass, field
from functools import partial
from typing import Any

from django.db import InterfaceError, OperationalError, close_old_connections
from django.utils import translation
from live.database_cut import DatabaseCut
from live.operations import current_operation, on_commit

from base.tenancy import context
from base.tenancy.limits import HubBusy

logger = logging.getLogger(__name__)

#: Jobs at once: with the worker's loop, five of the default alias's pool of 8 connections.
THREADS = 4
#: Jobs waiting at most; past it a job is dropped (its app's sweep sends it again).
QUEUED = 1000

#: How long ``insist`` goes on, and the pause before its second try, doubled up to the longest.
INSIST_SECONDS = 30
FIRST_PAUSE = 0.25
LONGEST_PAUSE = 2.0
#: The failures of a database that pass by themselves: every place of the business taken, or its connection lost.
PASSING = (HubBusy, DatabaseCut, OperationalError, InterfaceError)

#: Whether the running thread is one of a pool's (``release`` closes nothing anywhere else).
_thread = threading.local()


@dataclass(frozen=True)
class Lane:
    """A kind of job with a share of its own: at most ``threads`` of the pool's at once."""

    name: str
    threads: int


@dataclass(frozen=True, eq=False)
class Job:
    """``fn(*args)`` in ``database``: the context of the operation that asked."""

    fn: Callable[..., Any]
    args: tuple[Hashable, ...]
    database: context.DatabaseContext
    lane: Lane | None = None

    @property
    def key(self) -> tuple:
        """Which job it is: the same function with the same arguments is the same job."""
        return (self.fn, self.args)

    def run(self) -> None:
        with context.use_again(self.database):
            self.fn(*self.args)

    def __str__(self) -> str:
        name = f"{getattr(self.fn, '__module__', '?')}.{getattr(self.fn, '__qualname__', repr(self.fn))}"
        return f"{name}{self.args!r}"


@dataclass
class _Share:
    """What a lane has in the pool: how many of its jobs run or are next, and those that wait for one of them to end."""

    taken: int = 0
    held: deque[Job] = field(default_factory=deque)


class Pool:
    """The threads of the process that run the jobs: ``threads`` at once, at most ``queued`` waiting."""

    def __init__(self, *, threads: int = THREADS, queued: int = QUEUED) -> None:
        self._size = threads
        self._limit = queued
        self._jobs: queue.SimpleQueue[Job | None] = queue.SimpleQueue()
        self._lock = threading.Lock()
        #: The keys of the jobs that wait: a job already waiting is not queued twice.
        self._waiting: set[tuple] = set()
        self._threads: list[threading.Thread] = []
        self._shares: dict[str, _Share] = {}
        self._stopped = False

    def submit(self, job: Job) -> bool:
        """Queue ``job``; ``False`` when the same one already waits, the queue is full or the pool stopped."""
        with self._lock:
            if self._stopped:
                logger.warning("outbound: %s dropped: the worker is stopping; its app sends it again.", job)
                return False
            if job.key in self._waiting:
                return False
            if len(self._waiting) >= self._limit:
                logger.warning(
                    "outbound: %s dropped: %d jobs wait already; its app sends it again.", job, len(self._waiting)
                )
                return False
            self._waiting.add(job.key)
            self._line_up(job)
            if len(self._threads) < self._size:
                thread = threading.Thread(target=self._work, name=f"outbound-{len(self._threads) + 1}", daemon=True)
                self._threads.append(thread)
                thread.start()
        return True

    def _line_up(self, job: Job) -> None:
        """Put ``job`` in the queue or, its lane's share taken, among those that wait for it; the lock held."""
        if job.lane is None:
            self._jobs.put(job)
            return
        share = self._shares.setdefault(job.lane.name, _Share())
        if share.taken >= max(1, min(job.lane.threads, self._size - 1)):
            share.held.append(job)
            return
        share.taken += 1
        self._jobs.put(job)

    def _give_back(self, lane: Lane) -> None:
        """A job of ``lane`` ended: its place is the next one's that waits for it."""
        with self._lock:
            share = self._shares[lane.name]
            share.taken -= 1
            if share.held:
                self._line_up(share.held.popleft())

    def stop(self, grace: float) -> bool:
        """Drop what waits and give what runs ``grace`` seconds; ``True`` when nothing runs any more. A stopped pool
        takes nothing more."""
        with self._lock:
            self._stopped = True
            dropped = sum(len(share.held) for share in self._shares.values())
            for share in self._shares.values():
                share.held.clear()
            while True:
                try:
                    job = self._jobs.get_nowait()
                except queue.Empty:
                    break
                if job is not None:
                    dropped += 1
            self._waiting.clear()
            threads = [thread for thread in self._threads if thread.is_alive()]
            for _ in threads:
                self._jobs.put(None)  # each thread ends once its job, if any, is done
        if dropped:
            logger.warning("outbound: stopping: %d job(s) that waited were dropped; their apps send them again.", dropped)
        deadline = time.monotonic() + grace
        for thread in threads:
            thread.join(max(0.0, deadline - time.monotonic()))
        running = sum(thread.is_alive() for thread in threads)
        if running:
            logger.warning("outbound: stopped with %d job(s) still running: their lease sends them again.", running)
        return not running

    def _work(self) -> None:
        _thread.in_pool = True
        while True:
            job = self._jobs.get()
            if job is None:
                return
            with self._lock:
                self._waiting.discard(job.key)
            try:
                job.run()
            except Exception:
                logger.exception("outbound: %s failed; its app sends it again (its lease, its sweep).", job)
            finally:
                close_old_connections()
                if job.lane is not None:
                    self._give_back(job.lane)


_pool: Pool | None = None
_pool_lock = threading.Lock()


def _the_pool() -> Pool:
    global _pool
    with _pool_lock:
        if _pool is None:
            _pool = Pool()
        return _pool


def after_commit(fn: Callable[..., Any], *args: Hashable, lane: Lane | None = None) -> None:
    """Run ``fn(*args)`` after the COMMIT of the running operation, in a thread of the pool and in this operation's
    database context; nothing after a rollback. ``args`` say which job it is (ids: hashable, logged on a failure);
    ``lane``, the share of the threads it goes in."""
    job = Job(fn, args, context.current(), lane)
    hash(job.key)
    on_commit(partial(_submit, job), robust=True)


def _submit(job: Job) -> None:
    _the_pool().submit(job)


def release() -> None:
    """Give the connections of this job's thread back before it waits on the network, between two operations (an app
    opens a transaction only in one); outside a thread of the pool, nothing: a request's or a test's transaction is
    never closed under it."""
    if not getattr(_thread, "in_pool", False):
        return
    if current_operation.get() is not None:
        raise RuntimeError("outbound.release() inside an operation, whose transaction is open: it goes between two.")
    close_old_connections()


def insist(fn: Callable[..., Any], *args: Any) -> Any:
    """``fn(*args)``, tried again for ``INSIST_SECONDS`` at most while the database fails in a way that passes
    (``PASSING``), with no connection held between two tries; past that, its failure. ``fn`` keeps what the job already
    has, in an operation that is safe to run twice: a cut may come after its COMMIT."""
    deadline, pause = time.monotonic() + INSIST_SECONDS, FIRST_PAUSE
    while True:
        try:
            return fn(*args)
        except PASSING:
            if time.monotonic() + pause > deadline:
                raise
        release()
        time.sleep(pause)
        pause = min(pause * 2, LONGEST_PAUSE)


def apart(fn: Callable[..., Any], *args: Any) -> Any:
    """``fn(*args)`` run now in a thread of its own, in this operation's database context and language, and what it
    returns (or raises). An operation that touches no database (``database=False``: it waits on the network) reads its
    rows there, on another connection, given back as soon as ``fn`` ends: nothing of the read stays open while it
    waits. The thread starts with no context of the caller's: an operation ``fn`` runs is an operation of its own."""
    database, language = context.current(), translation.get_language()
    outcome: dict[str, Any] = {}

    def read() -> None:
        try:
            with context.use_again(database), translation.override(language):
                outcome["value"] = fn(*args)
        except BaseException as error:  # handed to the caller, who raises it
            outcome["error"] = error
        finally:
            close_old_connections()  # every alias has CONN_MAX_AGE 0: this closes what the read opened

    thread = threading.Thread(target=contextvars.Context().run, args=(read,), name="outbound-apart", daemon=True)
    thread.start()
    thread.join()
    if "error" in outcome:
        raise outcome["error"]
    return outcome["value"]


def stop(grace: float) -> bool:
    """The worker on its way out: what waits is dropped and what runs gets ``grace`` seconds (``Pool.stop``)."""
    with _pool_lock:
        pool = _pool
    return True if pool is None else pool.stop(grace)
