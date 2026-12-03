"""Migration 0014 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, every row there was is an item and the documents take free
blocks and an «attention of», while the code of before still writes lines; back, the sections and notes go (they carry
no money) and the documents and their items stay."""

from apps.invoice.tests.test_migrations_due_date import issue, kept
from apps.invoice.tests.test_migrations_quote_links import quote
from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0013_quote_links")]
AFTER = [(APP, "0014_document_rows_and_blocks")]
ITEM = {"quantity": 1, "unit_price": 1000, "tax_rate": 21, "base_amount": 1000, "tax_amount": 210, "total_amount": 1210}


def invoice_line(state, database, invoice, position: int, **more):
    lines = state.get_model(APP, "InvoiceLine").objects.using(database.alias)
    return lines.create(invoice_id=invoice.pk, position=position, **{"description": "Course", **ITEM, **more})


def quote_line(state, database, owner, position: int, **more):
    lines = state.get_model(APP, "QuoteLine").objects.using(database.alias)
    return lines.create(quote_id=owner.pk, position=position, **{"description": "Hours", **ITEM, **more})


def rows(state, database, model: str) -> list[tuple]:
    lines = state.get_model(APP, model).objects.using(database.alias).order_by("position")
    return list(lines.values_list("position", "description"))


def test_the_rows_and_blocks_come_with_0014_and_go_with_its_reverse(database):
    old = migrate(database, BEFORE)
    invoice_line(old, database, issue(old, database, 1), 1)
    quote_line(old, database, quote(old, database, 1), 1)
    assert "kind" not in columns(database, "invoice_invoiceline")

    new = migrate(database, AFTER)
    assert {"blocks", "customer_contact"} <= set(columns(database, "invoice_quote"))
    assert {"blocks", "customer_contact"} <= set(columns(database, "invoice_invoice"))
    assert "kind" in columns(database, "invoice_quoteline")
    kinds = new.get_model(APP, "InvoiceLine").objects.using(database.alias).values_list("kind", flat=True)
    assert list(kinds) == ["item"]
    # The deploy migrates first: the code of before writes its lines, all items, until it is replaced.
    invoice_line(old, database, issue(old, database, 2), 1)
    second = quote(new, database, 2, blocks=[{"kind": "lines"}], customer_contact="Ana")
    quote_line(new, database, second, 1, kind="section", description="Shop", **dict.fromkeys(ITEM, 0))
    quote_line(new, database, second, 2)
    expected = kept(new, database)

    back = migrate(database, BEFORE)
    assert "kind" not in columns(database, "invoice_quoteline")
    assert "blocks" not in columns(database, "invoice_invoice")
    assert kept(back, database) == expected
    assert rows(back, database, "QuoteLine") == [(1, "Hours"), (2, "Hours")]
    assert rows(back, database, "InvoiceLine") == [(1, "Course"), (1, "Course")]
