"""Migration 0012 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, the quotes' tables come and the code of before still issues
invoices; back, they go and the invoices stay."""

from apps.invoice.tests.test_migrations_due_date import issue, kept
from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0011_payment_details")]
AFTER = [(APP, "0012_quotes")]
QUOTE_TABLES = {"invoice_quote", "invoice_quoteline", "invoice_quoteseries"}


def tables(database) -> set[str]:
    with database.cursor() as cursor:
        return set(database.introspection.table_names(cursor)) & QUOTE_TABLES


def test_the_quotes_come_with_0012_and_go_with_its_reverse(database):
    old = migrate(database, BEFORE)
    issue(old, database, 1)
    assert tables(database) == set()

    new = migrate(database, AFTER)
    assert tables(database) == QUOTE_TABLES
    # The deploy migrates first: the code of before issues on the tables it knows until it is replaced.
    issue(old, database, 2)
    series = new.get_model(APP, "QuoteSeries").objects.using(database.alias).create(year=2026, current_number=1)
    new.get_model(APP, "Quote").objects.using(database.alias).create(
        series=series,
        sequence=1,
        number="PRE-2026-000001",
        date="2026-11-24",
        valid_until="2026-12-24",
        customer_name="Reformas Lema",
        base_amount=100,
        tax_amount=21,
        total_amount=121,
        currency="EUR",
    )
    expected = kept(new, database)

    back = migrate(database, BEFORE)
    assert tables(database) == set()
    assert kept(back, database) == expected
