"""``base.stop_request``: what the worker's signal handlers set and its loop waits on."""

import threading
import time

from base.stop_request import StopRequest


def test_nobody_asked_yet_and_the_wait_ends_with_its_time():
    stop = StopRequest()

    assert stop.wait(0.01) is False
    assert stop.is_set() is False


def test_a_request_wakes_the_wait_and_every_wait_after_it_ends_at_once():
    stop = StopRequest()
    asking = threading.Timer(0.05, stop.set)
    asking.start()
    started = time.monotonic()

    assert stop.wait(30) is True
    assert stop.wait(30) is True
    assert time.monotonic() - started < 15
    assert stop.is_set() is True
    asking.join()
