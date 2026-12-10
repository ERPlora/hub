"""Whether ``migrate_hubs`` opens a hub at all (``is_behind``), and its pass over the hubs behind."""

import gc
import logging

from django.db import DEFAULT_DB_ALIAS, connections
from django.db.migrations.state import StateApps

from base.tenancy.migrator import app_sets, hubs_pass, schema
from base.tenancy.tests import hubs
from base.tenancy.tests.hubs import (
    committed_database,
    make_cluster,
    make_database,
    make_hub,
    new_database,
)
from base.tenancy.tests.test_migrator import PLATFORM, leaves
from control.models.hubs import Hub

__all__ = ["committed_database", "make_cluster", "make_database", "make_hub", "new_database"]


def test_a_hub_is_behind_when_an_app_it_has_is_not_at_the_codes_leaf():
    leaf = leaves()
    # A hub with its own database has every portable app: current is all of them.
    current = {label: leaf[label] for label in (*PLATFORM, *app_sets.portable_apps())}

    assert not hubs_pass.is_behind(Hub(schema_apps=current))
    assert hubs_pass.is_behind(Hub(schema_apps={}))  # never confirmed
    assert hubs_pass.is_behind(Hub(schema_apps={**current, "base": "0001_initial"}))
    assert hubs_pass.is_behind(Hub(schema_apps={**current, "tax": "0001_initial"}))  # an older one of the code
    assert hubs_pass.is_behind(Hub(schema_apps=current, schema_state=Hub.SchemaState.BEHIND))
    assert not hubs_pass.is_behind(Hub(schema_apps={**current, "gone": "0009_later"}))  # a rollback's unknown label
    # A later code's migration (after a rollback): the database is ahead, not behind.
    assert not hubs_pass.is_behind(Hub(schema_apps={**current, "base": "0099_from_a_later_code"}))


def test_a_hub_without_an_app_it_never_turned_on_is_not_behind():
    """An app's tables are made the first time its hub turns it on (``base.app.enable`` → the worker's
    ``ensure_schema``), never by ``migrate_hubs``: a hub with its own database that lacks one is up to date."""
    leaf = leaves()
    every = {label: leaf[label] for label in (*PLATFORM, *app_sets.portable_apps())}
    without_tax = {label: name for label, name in every.items() if label != "tax"}
    platform_only = {label: leaf[label] for label in PLATFORM}

    assert not hubs_pass.is_behind(Hub(db_name="hub_x", schema_apps=every))
    assert not hubs_pass.is_behind(Hub(db_name="hub_x", schema_apps=without_tax))
    assert not hubs_pass.is_behind(Hub(db_name="hub_x", schema_apps=platform_only))


def test_migrate_hubs_brings_what_a_hub_has_to_the_leaf_and_never_makes_an_app_it_never_turned_on(
    new_database, make_hub
):
    hub = make_hub(new_database)
    tax = leaves()["tax"]
    schema.ensure_schema(hub, add=["tax"])  # what it turned on
    hub.refresh_from_db()
    Hub.objects.filter(pk=hub.pk).update(schema_state=Hub.SchemaState.BEHIND)

    result = hubs_pass.migrate_hubs_behind()

    assert hub.slug in result.migrated and result.failed == {}
    hub.refresh_from_db()
    assert hub.schema_apps["tax"] == tax
    assert "inventory" not in hub.schema_apps
    assert "inventory_product" not in hubs.table_names(new_database)
    assert not hubs_pass.is_behind(hub)


def test_a_pass_over_four_hubs_leaves_in_memory_what_a_pass_over_one_leaves(make_database, make_hub):
    """The models Django renders to migrate a database are reference cycles, some 30 MB a hub: they stay in memory until
    Python's collector happens to run. It is off here, so what is counted is what the pass itself lets go of."""

    def left_by_a_pass_over(count: int) -> int:
        for _ in range(count):
            make_hub(make_database())
        gc.collect()
        gc.disable()
        try:
            assert len(hubs_pass.migrate_hubs_behind().migrated) == count
            return sum(type(item) is StateApps for item in gc.get_objects())
        finally:
            gc.enable()

    one = left_by_a_pass_over(1)

    assert one > 0  # it does render models: an empty count would prove nothing
    assert left_by_a_pass_over(4) == one


def test_a_hub_that_breaks_halfway_is_named_and_the_ones_before_and_after_it_are_complete(
    make_database, make_hub, caplog
):
    caplog.set_level(logging.INFO, logger="base.tenancy.migrator")
    before, broken, after = sorted((make_hub(make_database()) for _ in range(3)), key=lambda hub: hub.slug)
    with hubs._maintenance(broken.db_name) as conn:
        conn.execute("CREATE TABLE base_hub_identity (in_the_way int)")  # a table one of its migrations makes

    result = hubs_pass.migrate_hubs_behind()

    assert result.migrated == [before.slug, after.slug]
    assert list(result.failed) == [broken.slug] and "base_hub_identity" in result.failed[broken.slug]
    for hub in (before, broken, after):
        hub.refresh_from_db()
    assert hubs_pass.is_behind(broken) and not hubs_pass.is_behind(before) and not hubs_pass.is_behind(after)
    started = [record.getMessage() for record in caplog.records if record.levelno == logging.INFO]
    assert started == [
        f"migrate_hubs: hub {hub.slug} ({hub.db_name}), {position} of 3."
        for position, hub in enumerate((before, broken, after), start=1)
    ]
    (left_behind,) = [record for record in caplog.records if record.levelno == logging.ERROR]
    assert f"{broken.slug} ({broken.db_name})" in left_behind.getMessage() and left_behind.exc_info

    with hubs._maintenance(broken.db_name) as conn:
        conn.execute("DROP TABLE base_hub_identity")

    assert hubs_pass.migrate_hubs_behind().migrated == [broken.slug]  # it goes on from where it stopped


def test_control_s_connection_lost_on_one_hub_does_not_stop_the_next(make_hub, monkeypatch):
    first, second = sorted((make_hub(f"hub_{n}") for n in range(2)), key=lambda hub: hub.slug)

    def ensure_schema(hub):
        if hub.slug == first.slug:
            connections[DEFAULT_DB_ALIAS].connection.close()  # the server went away under Django's feet
        Hub.objects.filter(pk=hub.pk).update(schema_state=Hub.SchemaState.CURRENT)

    monkeypatch.setattr(schema, "ensure_schema", ensure_schema)

    result = hubs_pass.migrate_hubs_behind()

    assert (list(result.failed), result.migrated) == ([first.slug], [second.slug])
