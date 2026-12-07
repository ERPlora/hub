"""Migration 0026 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, what each invoice took of each item of its quote is kept: a quote
with a single invoice says it took everything invoiced of it; one invoiced in several invoices before cannot say which
took what and keeps none. Back, the table goes and the quotes and their invoices stay."""

from decimal import Decimal

from apps.invoice.tests.test_migrations_due_date import issue
from apps.invoice.tests.test_migrations_quote_invoicing import row
from apps.invoice.tests.test_migrations_quote_links import quote
from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0025_line_catalog_refs")]
AFTER = [(APP, "0026_quote_line_invoicings")]
TABLE = "invoice_quotelineinvoicing"


def there(database) -> bool:
    with database.cursor() as cursor:
        return TABLE in database.introspection.table_names(cursor)


def invoiced_items(state, database, owner, quantities) -> list:
    lines = [row(state, database, owner, position, quantity) for position, quantity in enumerate(quantities)]
    rows = state.get_model(APP, "QuoteLine").objects.using(database.alias)
    for line, quantity in zip(lines, quantities, strict=True):
        rows.filter(pk=line.pk).update(invoiced_quantity=quantity or 0)
    return lines


def taken(state, database) -> list[tuple]:
    found = state.get_model(APP, "QuoteLineInvoicing").objects.using(database.alias)
    return sorted(found.values_list("line__quote__number", "line__position", "invoice__number", "quantity"))


def test_what_each_invoice_took_comes_with_0026_and_goes_with_its_reverse(database):
    old = migrate(database, BEFORE)
    once = quote(old, database, 1, status="partially_invoiced")
    invoiced_items(old, database, once, ["8", None, "0"])
    once.invoices.add(issue(old, database, 1))
    parts = quote(old, database, 2, status="invoiced")
    invoiced_items(old, database, parts, ["20"])
    parts.invoices.add(issue(old, database, 2), issue(old, database, 3))
    waiting = quote(old, database, 3, status="accepted")
    invoiced_items(old, database, waiting, ["0"])
    assert not there(database)

    new = migrate(database, AFTER)
    assert taken(new, database) == [("PRE-2026-000001", 0, "FACT-2026-000001", Decimal("8"))]

    back = migrate(database, BEFORE)
    assert not there(database)
    quotes = back.get_model(APP, "Quote").objects.using(database.alias).order_by("sequence")
    assert [(found.number, found.status, found.invoices.count()) for found in quotes] == [
        ("PRE-2026-000001", "partially_invoiced", 1),
        ("PRE-2026-000002", "invoiced", 2),
        ("PRE-2026-000003", "accepted", 0),
    ]
