"""What a process works out from its code once, the first time it is asked for, and keeps while it lives. It takes
seconds: when it fails, the log says why and it is not tried again until ``RETRY_SECONDS`` later, so the requests in
between are refused at once."""

import logging
import threading
import time
from collections.abc import Callable

from live.errors import OperationError

RETRY_SECONDS = 60

logger = logging.getLogger(__name__)


class WorkedOut[T]:
    def __init__(self, what: str, work: Callable[[], T]) -> None:
        self._what = what
        self._work = work
        self._lock = threading.Lock()
        self._kept: T | None = None
        self._retry_at: float | None = None

    def get(self) -> T:
        """The same one every time; whoever asks while it is worked out waits."""
        with self._lock:
            if self._kept is None:
                self._kept = self._worked_out()
            return self._kept

    def _worked_out(self) -> T:
        if self._retry_at is not None and time.monotonic() < self._retry_at:
            raise self._missing()
        try:
            return self._work()
        except Exception as error:
            self._retry_at = time.monotonic() + RETRY_SECONDS
            logger.exception("%s could not be worked out; the next try, in %s s", self._what, RETRY_SECONDS)
            raise self._missing() from error

    def _missing(self) -> OperationError:
        return OperationError(
            f"{self._what} could not be worked out: the log of the Hub says why.",
            code="base.operations_catalog_missing",
            status=503,
        )
