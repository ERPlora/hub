"""Redsys's reads: importing its queries registers each of them, with who may run it and whether an API key reaches it."""

from live.operations import registry

from apps.redsys import queries
from apps.redsys.apps import MANAGE_SETTINGS


def test_its_reads_who_may_run_them_and_which_an_api_key_reaches():
    reads = {name: op for name, op in registry.items() if op.app_label == "redsys" and op.kind == "query"}
    assert {name: (op.permission, op.expose_api) for name, op in reads.items()} == {
        "redsys.settings.get": (MANAGE_SETTINGS, True),
    }
    assert {op.fn.__module__ for op in reads.values()} == {queries.settings.__name__}
