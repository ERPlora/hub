"""Migration 0020 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, each quote and each invoice may keep the template it takes its
look from, empty for those made before; back, the two columns go and nothing else changes."""

from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0019_document_template")]
AFTER = [(APP, "0020_document_template_links")]
TABLES = ("invoice_quote", "invoice_invoice")


def columns(database, table: str) -> set[str]:
    with database.cursor() as cursor:
        return {column.name for column in database.introspection.get_table_description(cursor, table)}


def test_0020_links_quotes_and_invoices_to_a_template_and_its_reverse_unlinks_them(database):
    migrate(database, BEFORE)
    before = {table: columns(database, table) for table in TABLES}
    assert all("template_id" not in found for found in before.values())

    migrate(database, AFTER)
    assert {table: columns(database, table) for table in TABLES} == {
        table: found | {"template_id"} for table, found in before.items()
    }

    migrate(database, BEFORE)
    assert {table: columns(database, table) for table in TABLES} == before
