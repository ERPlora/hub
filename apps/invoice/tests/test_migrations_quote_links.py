"""Migration 0013 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, a quote takes the invoice it became and the emails' log takes
quotes, and the code of before still issues and emails invoices; back, the emails of quotes go with the columns, and the
invoices, their emails and the quotes stay."""

from apps.invoice.tests.test_migrations_due_date import issue, kept
from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0012_quotes")]
AFTER = [(APP, "0013_quote_links")]


def quote(state, database, sequence: int, **more):
    series, _created = state.get_model(APP, "QuoteSeries").objects.using(database.alias).get_or_create(year=2026)
    return state.get_model(APP, "Quote").objects.using(database.alias).create(
        series=series,
        sequence=sequence,
        number=f"PRE-2026-{sequence:06d}",
        date="2026-11-24",
        valid_until="2026-12-24",
        customer_name="Reformas Lema",
        base_amount=100,
        tax_amount=21,
        total_amount=121,
        currency="EUR",
        **more,
    )


def emails(state, database):
    return state.get_model(APP, "InvoiceEmail").objects.using(database.alias)


def test_the_links_of_a_quote_come_with_0013_and_go_with_its_reverse(database):
    old = migrate(database, BEFORE)
    emails(old, database).create(invoice_id=issue(old, database, 1).pk, to_address="ana@example.com")
    quote(old, database, 1)
    assert "invoice_id" not in columns(database, "invoice_quote")

    new = migrate(database, AFTER)
    assert "invoice_id" in columns(database, "invoice_quote")
    assert "quote_id" in columns(database, "invoice_invoiceemail")
    # The deploy migrates first: the code of before issues and emails invoices until it is replaced.
    emails(old, database).create(invoice_id=issue(old, database, 2).pk, to_address="ana@example.com")
    invoiced = quote(new, database, 2, status="invoiced", invoice_id=issue(new, database, 3).pk)
    emails(new, database).create(quote_id=invoiced.pk, to_address="ana@example.com")
    expected = kept(new, database)

    back = migrate(database, BEFORE)
    assert "invoice_id" not in columns(database, "invoice_quote")
    assert "quote_id" not in columns(database, "invoice_invoiceemail")
    assert kept(back, database) == expected
    assert emails(back, database).count() == 2
    quotes = back.get_model(APP, "Quote").objects.using(database.alias).order_by("sequence")
    assert list(quotes.values_list("number", "status")) == [("PRE-2026-000001", "pending"), ("PRE-2026-000002", "invoiced")]
