"""Migration 0025 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, a quote's item may name its product, its service and its tax
category, and an invoice's line its service; the rows of before, and the ones the code of before still writes during
the deploy, name none. Back, the columns go and the rows stay."""

from apps.invoice.tests.test_migrations_document_template_links import columns
from apps.invoice.tests.test_migrations_quote_links import quote
from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0024_quote_invoice_links")]
AFTER = [(APP, "0025_line_catalog_refs")]
ADDED = {"invoice_quoteline": {"product_id", "service_id", "tax_category_key"}, "invoice_invoiceline": {"service_id"}}


def quote_lines(state, database):
    return state.get_model(APP, "QuoteLine").objects.using(database.alias)


def quoted(state, database, sequence: int):
    """A quote of one item, written as the code of ``state`` writes it."""
    quote_lines(state, database).create(
        quote=quote(state, database, sequence),
        position=1,
        description="Hours of work",
        quantity=1,
        unit_price=100,
        tax_rate=21,
        base_amount=100,
        tax_amount=21,
        total_amount=121,
    )


def test_0025_lets_each_line_name_its_product_service_and_category_and_its_reverse_drops_them(database):
    old = migrate(database, BEFORE)
    quoted(old, database, 1)
    before = {table: columns(database, table) for table in ADDED}
    assert all(not added & before[table] for table, added in ADDED.items())

    new = migrate(database, AFTER)
    assert {table: columns(database, table) for table in ADDED} == {
        table: before[table] | added for table, added in ADDED.items()
    }
    # The deploy migrates first: the code of before writes quotes beside the new columns until it is replaced.
    quoted(old, database, 2)
    kept = quote_lines(new, database).values_list("product_id", "service_id", "tax_category_key")
    assert list(kept) == [(None, None, ""), (None, None, "")]

    back = migrate(database, BEFORE)
    assert {table: columns(database, table) for table in ADDED} == before
    assert quote_lines(back, database).count() == 2
