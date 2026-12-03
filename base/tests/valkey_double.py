"""A stand-in for redis-py's client on Valkey, for the commands the worker's visit index sends (``base.visit_index``).

It answers as a client made with ``decode_responses=True`` does: members and values come back as ``str``. It refuses what
redis-py or the server refuse (a ``ZADD`` without members or with ``NX`` and ``LT`` at once, a ``ZREM`` of nothing), so a
call that would fail on Valkey fails here too. ``down = True`` makes every call fail as a Valkey that does not answer;
``clock`` (seconds) is what the expiries count on.
"""

import time
from collections.abc import Callable
from typing import ClassVar

from redis.exceptions import ConnectionError as RedisConnectionError
from redis.exceptions import DataError, ResponseError


def _zadd_refused(name: str, mapping: dict, nx: bool = False, lt: bool = False) -> None:
    """What redis-py refuses of a ``ZADD`` before sending it."""
    if not mapping:
        raise DataError("ZADD requires at least one element/score pair")
    if nx and lt:
        raise DataError("Only one of 'nx', 'lt', or 'gr' may be defined.")


class FakeValkey:
    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self.clock = clock
        self.down = False
        self.sets: dict[str, dict[str, float]] = {}
        self.strings: dict[str, str] = {}
        self.deadlines: dict[str, float] = {}

    def zadd(self, name: str, mapping: dict, nx: bool = False, lt: bool = False) -> int:
        _zadd_refused(name, mapping, nx=nx, lt=lt)
        self._answering(name)
        members = self.sets.setdefault(name, {})
        added = 0
        for member, score in mapping.items():
            known = members.get(member)
            if known is None:
                added += 1
                members[member] = float(score)
            elif not nx and (not lt or score < known):
                members[member] = float(score)
        return added

    def zrange(self, name: str, start, end, byscore: bool = False, offset: int | None = None, num: int | None = None):
        self._answering(name)
        ordered = sorted(self.sets.get(name, {}).items(), key=lambda item: (item[1], item[0]))
        if not byscore:
            stop = None if end == -1 else end + 1
            return [member for member, _score in ordered[start:stop]]
        low = float("-inf") if start == "-inf" else float(start)
        found = [member for member, score in ordered if low <= score <= float(end)]
        first = offset or 0
        return found[first:] if num is None else found[first : first + num]

    def zrem(self, name: str, *members: str) -> int:
        self._answering(name)
        if not members:
            raise ResponseError("wrong number of arguments for 'zrem' command")
        known = self.sets.get(name, {})
        removed = sum(1 for member in members if known.pop(member, None) is not None)
        if name in self.sets and not known:
            self._forget(name)
        return removed

    def expire(self, name: str, time: int) -> bool:
        return self._expire_at(name, self.clock() + time)

    def pexpire(self, name: str, time: int) -> bool:
        return self._expire_at(name, self.clock() + time / 1000)

    def ttl(self, name: str) -> int:
        self._answering(name)
        if not self._exists(name):
            return -2
        deadline = self.deadlines.get(name)
        return -1 if deadline is None else round(deadline - self.clock())

    def set(self, name: str, value: str, px: int | None = None, nx: bool = False) -> bool | None:
        self._answering(name)
        if nx and self._exists(name):
            return None
        self.strings[name] = value
        self.deadlines.pop(name, None)
        if px is not None:
            self.deadlines[name] = self.clock() + px / 1000
        return True

    def get(self, name: str) -> str | None:
        self._answering(name)
        return self.strings.get(name)

    def unlink(self, *names: str) -> int:
        for name in names:
            self._answering(name)
        gone = [name for name in names if self._exists(name)]
        for name in gone:
            self._forget(name)
        return len(gone)

    def pipeline(self, transaction: bool = True) -> "FakePipeline":
        return FakePipeline(self)

    def flushall(self) -> None:
        """Every key gone, as a Valkey that restarted empty."""
        self.sets, self.strings, self.deadlines = {}, {}, {}

    def _expire_at(self, name: str, deadline: float) -> bool:
        self._answering(name)
        if not self._exists(name):
            return False
        self.deadlines[name] = deadline
        return True

    def _answering(self, name: str) -> None:
        if self.down:
            raise RedisConnectionError("Error 111 connecting to valkey:6379. Connection refused.")
        deadline = self.deadlines.get(name)
        if deadline is not None and deadline <= self.clock():
            self._forget(name)

    def _exists(self, name: str) -> bool:
        return name in self.sets or name in self.strings

    def _forget(self, name: str) -> None:
        self.sets.pop(name, None)
        self.strings.pop(name, None)
        self.deadlines.pop(name, None)


class FakePipeline:
    """Commands queued, sent together by ``execute``, as redis-py's pipeline without a transaction does: what the client
    refuses fails when it is queued; a Valkey that does not answer runs none; otherwise every command runs, and the
    first the server refused is raised after."""

    CLIENT_CHECKS: ClassVar[dict[str, Callable[..., None]]] = {"zadd": _zadd_refused}

    def __init__(self, server: FakeValkey) -> None:
        self._server = server
        self._queued: list[tuple[str, tuple, dict]] = []

    def __getattr__(self, command: str):
        def queue(*args, **kwargs) -> "FakePipeline":
            check = self.CLIENT_CHECKS.get(command)
            if check is not None:
                check(*args, **kwargs)
            self._queued.append((command, args, kwargs))
            return self

        return queue

    def execute(self) -> list:
        queued, self._queued = self._queued, []
        if self._server.down:
            raise RedisConnectionError("Error 111 connecting to valkey:6379. Connection refused.")
        answers = []
        for command, args, kwargs in queued:
            try:
                answers.append(getattr(self._server, command)(*args, **kwargs))
            except ResponseError as error:
                answers.append(error)
        refused = next((answer for answer in answers if isinstance(answer, ResponseError)), None)
        if refused is not None:
            raise refused
        return answers
