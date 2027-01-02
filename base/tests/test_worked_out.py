"""What a process works out once from its code (``base.worked_out``): kept while it lives, and not tried again at every
request when it fails."""

import logging
import threading

import pytest
from live.errors import OperationError

from base import worked_out
from base.worked_out import RETRY_SECONDS, WorkedOut


@pytest.fixture
def clock(monkeypatch) -> list[float]:
    now = [1000.0]
    monkeypatch.setattr(worked_out.time, "monotonic", lambda: now[0])
    return now


def failing(tries: list, *, until: int = 99):
    def work() -> str:
        tries.append(True)
        if len(tries) <= until:
            raise ValueError("no module named packages")
        return "the catalogue"

    return work


def test_it_is_worked_out_the_first_time_and_kept():
    tries = []
    kept = WorkedOut("the catalogue", failing(tries, until=0))
    assert (kept.get(), kept.get(), tries) == ("the catalogue", "the catalogue", [True])


def test_whoever_asks_while_it_is_worked_out_waits_for_that_same_one():
    working, done = threading.Event(), threading.Event()
    tries, got = [], []

    def work() -> object:
        tries.append(True)
        working.set()
        done.wait(5)
        return object()

    kept = WorkedOut("the catalogue", work)
    first, second = (threading.Thread(target=lambda: got.append(kept.get())) for _ in range(2))
    first.start()
    assert working.wait(5)
    second.start()
    second.join(0.2)
    assert second.is_alive()
    done.set()
    first.join(5)
    second.join(5)
    assert tries == [True]
    assert got[0] is got[1]


def test_when_it_fails_the_log_says_why_and_it_is_not_tried_at_every_request(clock, caplog):
    tries = []
    kept = WorkedOut("the catalogue", failing(tries))
    for _ in range(3):
        with pytest.raises(OperationError) as refused:
            kept.get()
        assert (refused.value.code, refused.value.status) == ("base.operations_catalog_missing", 503)
    assert tries == [True]
    [logged] = [record for record in caplog.records if record.levelno == logging.ERROR]
    assert "the catalogue" in logged.getMessage() and "no module named packages" in str(logged.exc_info[1])


def test_after_a_failure_it_is_tried_again_once_the_wait_is_over(clock):
    tries = []
    kept = WorkedOut("the catalogue", failing(tries, until=1))
    with pytest.raises(OperationError):
        kept.get()
    clock[0] += RETRY_SECONDS - 1
    with pytest.raises(OperationError):
        kept.get()
    clock[0] += 1
    assert (kept.get(), len(tries)) == ("the catalogue", 2)
