"""The migrations that give a record the key of the attempt that made it (``base.attempts.Attempted``), both ways, on a
business's own database cloned from the template and through the migrator's alias, as ``migrate_hubs`` runs them.
Forward, the table takes the columns the migration adds, with no attempt for what was made before; back, they go and
nothing else changes.

The migrations are found on disk, every one of a business's database that adds ``attempt_key`` or ``attempt_digest``
to a model: a new one is checked here the day it is written, with no list to keep."""

import pytest
from django.apps import apps
from django.db.migrations.loader import MigrationLoader
from django.db.migrations.operations import AddField

from apps.whatsapp_inbox.tests.test_migrations import database, migrate
from base.tenancy import inventory

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

ATTEMPT = frozenset({"attempt_key", "attempt_digest"})


def attempt_migrations() -> list[tuple[str, str, str, str, frozenset[str]]]:
    """``(app, migration before, migration, table, columns it adds)`` of each model a migration gives its attempt."""
    found: dict[tuple[str, str, str, str], set[str]] = {}
    for (app, name), migration in MigrationLoader(None, ignore_no_migrations=True).disk_migrations.items():
        [before] = [parent for label, parent in migration.dependencies if label == app] or [None]
        for operation in migration.operations:
            if not (isinstance(operation, AddField) and operation.name in ATTEMPT):
                continue
            model = apps.get_model(app, operation.model_name)
            if inventory.classify(model) == inventory.HUB:
                found.setdefault((app, before, name, model._meta.db_table), set()).add(operation.name)
    return [(*row, frozenset(added)) for row, added in sorted(found.items())]


def columns(database, table: str) -> dict[str, bool]:
    """Each column of ``table`` and whether it may be empty."""
    with database.cursor() as cursor:
        return {column.name: column.null_ok for column in database.introspection.get_table_description(cursor, table)}


def test_the_migrations_are_found_on_disk():
    found = {(app, name, table) for app, _, name, table, _ in attempt_migrations()}
    assert {
        ("service", "0011_attempt_key", "service_redemption"),
        ("tip", "0007_attempt_key", "tip_tip"),
        ("flow", "0012_attempt_key", "flow_flowrun"),
    } <= found
    assert all(before for _, before, _, _, _ in attempt_migrations())


@pytest.mark.parametrize(
    ("app", "before", "after", "table", "added"),
    [pytest.param(*row, id=f"{row[2]}-{row[3]}") for row in attempt_migrations()],
)
def test_the_table_takes_its_attempt_and_the_reverse_takes_it_away(database, app, before, after, table, added):
    migrate(database, [(app, before)])
    without = columns(database, table)
    assert added.isdisjoint(without)

    migrate(database, [(app, after)])
    with_it = columns(database, table)
    assert set(with_it) == set(without) | added
    assert with_it.get("attempt_key", True)

    migrate(database, [(app, before)])
    assert columns(database, table) == without
