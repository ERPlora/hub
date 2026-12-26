"""The request to stop a process, made from its signal handlers."""

import contextlib
import queue


class StopRequest:
    """Used as a ``threading.Event``, whose ``set`` hangs in a signal handler that interrupts the ``wait`` of its own
    thread: both take the same lock. ``queue.SimpleQueue.put`` is safe there. Any thread may look at ``is_set``; only
    one waits."""

    def __init__(self) -> None:
        self._asked = False
        self._bell: queue.SimpleQueue[None] = queue.SimpleQueue()

    def set(self) -> None:
        self._asked = True
        self._bell.put(None)

    def is_set(self) -> bool:
        return self._asked

    def wait(self, seconds: float) -> bool:
        """Sleep until a stop is asked or ``seconds`` pass; whether it was asked."""
        if not self._asked:
            with contextlib.suppress(queue.Empty):
                self._bell.get(timeout=seconds)
        return self._asked
