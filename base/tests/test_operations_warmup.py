"""The catalogue of operations, and in the web also the index of its search, are worked out on a thread of their own
when a process starts: it takes seconds, which the first request or the first turn of the agent would otherwise wait."""

import importlib
import threading
from io import StringIO

from django.core.management import call_command
from live.errors import OperationError

from base import operations_search_index, operations_told, operations_warmup, worker


def test_warming_works_out_the_catalogue_and_where_it_is_searched_also_its_index(monkeypatch):
    asked = []
    monkeypatch.setattr(operations_told, "current", lambda: asked.append("catalogue"))
    monkeypatch.setattr(operations_search_index, "current", lambda: asked.append("index"))
    operations_warmup.warm(search=True)
    operations_warmup.warm(search=False)
    assert asked == ["catalogue", "index", "catalogue"]


def test_what_cannot_be_worked_out_at_the_start_does_not_break_the_thread(monkeypatch):
    def refused() -> None:
        raise OperationError("The log says why.", code="base.operations_catalog_missing", status=503)

    monkeypatch.setattr(operations_told, "current", refused)
    operations_warmup.warm(search=True)


def test_starting_warms_them_on_a_thread_that_never_holds_the_process_up(monkeypatch, settings):
    settings.OPERATIONS_WARMUP_ENABLED = True
    warmed = []
    monkeypatch.setattr(operations_warmup, "warm", lambda *, search: warmed.append(search))
    thread = operations_warmup.start(search=True)
    thread.join(5)
    assert warmed == [True]
    assert thread.daemon


def test_the_tests_warm_nothing_on_a_thread_of_their_own(monkeypatch):
    warmed = threading.Event()
    monkeypatch.setattr(operations_warmup, "warm", lambda *, search: warmed.set())
    assert operations_warmup.start(search=True) is None
    assert not warmed.is_set()


def test_serving_the_hub_warms_the_catalogue_and_its_index(monkeypatch):
    import config.asgi

    started = []
    monkeypatch.setattr(operations_warmup, "start", lambda *, search: started.append(search))
    importlib.reload(config.asgi)
    assert started == [True]


def test_the_worker_warms_the_catalogue_its_agent_reads_and_no_index(monkeypatch):
    started = []
    monkeypatch.setattr(operations_warmup, "start", lambda *, search: started.append(search))
    monkeypatch.setattr(worker, "run", lambda stop, **options: 0)
    call_command("run_worker", stdout=StringIO())
    assert started == [False]
