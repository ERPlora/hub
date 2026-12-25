"""Every operation's schemas are built once, when the Hub starts serving, on a thread of their own: the first read of
the automations' catalog after a deploy would otherwise build them all inside its business's transaction."""

import importlib
import threading

from live.assistant import input_schema, output_schema
from live.operations import registry

from base import schema_warmup
from base.tests.schema_builds import schemas_built

__all__ = ["schemas_built"]


def test_once_warmed_no_operation_builds_its_schemas_again(schemas_built):
    input_schema.cache_clear()
    output_schema.cache_clear()
    schema_warmup.warm()
    schemas_built.clear()
    for op in registry.values():
        input_schema(op)
        output_schema(op)
    assert schemas_built == []


def test_starting_warms_them_on_a_thread_that_never_holds_the_server_up(monkeypatch, settings):
    settings.SCHEMA_WARMUP_ENABLED = True
    warmed = threading.Event()
    monkeypatch.setattr(schema_warmup, "warm", warmed.set)
    thread = schema_warmup.start()
    thread.join(5)
    assert warmed.is_set()
    assert thread.daemon


def test_the_tests_warm_nothing_on_a_thread_of_their_own(monkeypatch):
    warmed = threading.Event()
    monkeypatch.setattr(schema_warmup, "warm", warmed.set)
    assert schema_warmup.start() is None
    assert not warmed.is_set()


def test_serving_the_hub_starts_the_warm_up(monkeypatch):
    import config.asgi

    started = []
    monkeypatch.setattr(schema_warmup, "start", lambda: started.append(True))
    importlib.reload(config.asgi)
    assert started == [True]
