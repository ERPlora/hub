"""Migrations 0020 and 0021 of the invoice app, both ways, on a business's own database cloned from the template and
through the migrator's alias, as ``migrate_hubs`` runs it. Forward, a quote keeps the invoice it became among its
invoices and its items count as invoiced in full, while the code of before still links a quote with its invoice; back,
a quote invoiced in parts is left invoiced with its first invoice, and the quantities go with their column."""

from decimal import Decimal

from apps.invoice.tests.test_migrations_due_date import issue
from apps.invoice.tests.test_migrations_quote_links import quote
from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0019_document_template")]
AFTER = [(APP, "0021_quote_invoice_links")]


def row(state, database, owner, position: int, quantity: str | None = None):
    """An item of ``quantity`` units of ``owner``, or a section without one."""
    figures = {"base_amount": 0, "tax_amount": 0, "total_amount": 0, "unit_price": 0, "tax_rate": 0}
    kind = "item" if quantity else "section"
    return state.get_model(APP, "QuoteLine").objects.using(database.alias).create(
        quote_id=owner.pk, position=position, kind=kind, description="Work", quantity=quantity or 0, **figures
    )


def invoiced(state, database, owner) -> list[Decimal]:
    rows = state.get_model(APP, "QuoteLine").objects.using(database.alias).filter(quote_id=owner.pk)
    return list(rows.order_by("position").values_list("invoiced_quantity", flat=True))


def links(state, database, owner) -> list[str]:
    found = state.get_model(APP, "Quote").objects.using(database.alias).get(pk=owner.pk)
    return list(found.invoices.order_by("sequence").values_list("number", flat=True))


def test_the_invoices_of_a_quote_come_with_0021_and_go_with_its_reverse(database):
    old = migrate(database, BEFORE)
    done = quote(old, database, 1, status="invoiced", invoice_id=issue(old, database, 1).pk)
    for position, quantity in enumerate(["2", None, "3.5"]):
        row(old, database, done, position, quantity)
    waiting = quote(old, database, 2, status="accepted")
    row(old, database, waiting, 0, "4")
    assert "invoiced_quantity" not in columns(database, "invoice_quoteline")

    new = migrate(database, AFTER)
    assert links(new, database, done) == ["FACT-2026-000001"]
    assert invoiced(new, database, done) == [Decimal("2"), Decimal("0"), Decimal("3.5")]
    assert (links(new, database, waiting), invoiced(new, database, waiting)) == ([], [Decimal("0")])
    # The deploy migrates first: the code of before links a quote with its invoice until it is replaced.
    quote(old, database, 3, status="invoiced", invoice_id=issue(old, database, 2).pk)
    parts = quote(new, database, 4, status="partially_invoiced")
    parts.invoices.add(issue(new, database, 3), issue(new, database, 4))

    back = migrate(database, BEFORE)
    assert "invoiced_quantity" not in columns(database, "invoice_quoteline")
    quotes = back.get_model(APP, "Quote").objects.using(database.alias).order_by("sequence")
    assert list(quotes.values_list("number", "status", "invoice__number")) == [
        ("PRE-2026-000001", "invoiced", "FACT-2026-000001"),
        ("PRE-2026-000002", "accepted", None),
        ("PRE-2026-000003", "invoiced", "FACT-2026-000002"),
        ("PRE-2026-000004", "invoiced", "FACT-2026-000003"),
    ]
