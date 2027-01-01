"""The catalogue of operations, and where the assistant of the browser searches it also the index of its search,
worked out on a thread of their own when a process starts: it takes seconds, which the first request or the first turn
of the agent after a deploy would otherwise wait. Off in the tests."""

import threading

from django.conf import settings

from base import operations_search_index, operations_told


def warm(*, search: bool) -> None:
    operations_told.current()
    if search:
        operations_search_index.current()


def start(*, search: bool) -> threading.Thread | None:
    if not settings.OPERATIONS_WARMUP_ENABLED:
        return None
    thread = threading.Thread(target=warm, kwargs={"search": search}, name="hub-operations-warmup", daemon=True)
    thread.start()
    return thread
