"""Whether what runs now was asked of the assistant: it runs as the person, so the caller alone does not tell what the
assistant wrote from what the person did."""

from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar

_RUNNING: ContextVar[bool] = ContextVar("assistant_on_behalf", default=False)


def of_a_person() -> bool:
    """Whether the assistant runs this for a person."""
    return _RUNNING.get()


@contextmanager
def running() -> Iterator[None]:
    """What runs inside is one of the assistant's tools."""
    token = _RUNNING.set(True)
    try:
        yield
    finally:
        _RUNNING.reset(token)
