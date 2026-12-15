"""Migration 0028 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, each invoice line may keep the unit its quantity is counted in,
empty for those made before and for whatever inserts a line without it; back, the column goes and nothing else
changes."""

from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0027_custom_data")]
AFTER = [(APP, "0028_line_unit")]
TABLE = "invoice_invoiceline"


def columns(database) -> dict[str, object]:
    with database.cursor() as cursor:
        return {column.name: column.default for column in database.introspection.get_table_description(cursor, TABLE)}


def test_0028_gives_each_line_its_unit_empty_by_default_and_its_reverse_takes_it_away(database):
    migrate(database, BEFORE)
    before = columns(database)
    assert "unit" not in before

    migrate(database, AFTER)
    after = columns(database)
    assert set(after) == set(before) | {"unit"}
    assert "''" in str(after["unit"])

    migrate(database, BEFORE)
    assert columns(database) == before
