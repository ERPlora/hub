"""Migration 0014 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, every row of a quote and of an invoice is an item, and a quote
and an invoice have no blocks and are for nobody's attention; the code of before still writes them, and a section or a note with money
is refused. Back, the columns go and the quotes, the invoices and their rows stay."""

import pytest
from django.db import IntegrityError, transaction

from apps.invoice.tests.test_migrations_due_date import issue, kept
from apps.invoice.tests.test_migrations_quote_links import quote
from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0013_quote_links")]
AFTER = [(APP, "0014_document_layout")]
ROW = {"description": "Hours of work", "quantity": "1", "unit_price": 100, "tax_rate": "21"}
MONEY = {"base_amount": 100, "tax_amount": 21, "total_amount": 121}


def quote_line(state, database, quote_id, position: int, **more):
    return state.get_model(APP, "QuoteLine").objects.using(database.alias).create(
        quote_id=quote_id, position=position, **{**ROW, **MONEY, **more}
    )


def invoice_line(state, database, invoice_id, position: int, **more):
    return state.get_model(APP, "InvoiceLine").objects.using(database.alias).create(
        invoice_id=invoice_id, position=position, **{**ROW, **MONEY, **more}
    )


def rows(state, database, model: str) -> list[tuple]:
    found = state.get_model(APP, model).objects.using(database.alias).order_by("position")
    return list(found.values_list("position", "description", "total_amount"))


def test_the_kind_of_a_row_the_blocks_and_the_attention_come_with_0014_and_go_with_its_reverse(database):
    old = migrate(database, BEFORE)
    first = quote(old, database, 1)
    quote_line(old, database, first.pk, 1)
    invoice_line(old, database, issue(old, database, 1).pk, 1)

    new = migrate(database, AFTER)
    assert {"blocks", "attention"} <= columns(database, "invoice_quote")
    assert {"blocks", "attention"} <= columns(database, "invoice_invoice")
    assert "kind" in columns(database, "invoice_quoteline")
    assert "kind" in columns(database, "invoice_invoiceline")
    lines = new.get_model(APP, "QuoteLine").objects.using(database.alias)
    assert list(lines.values_list("kind", flat=True)) == ["item"]
    stored = new.get_model(APP, "Quote").objects.using(database.alias).get(pk=first.pk)
    assert (stored.blocks, stored.attention) == ([], "")
    # The deploy migrates first: the code of before writes quotes, invoices and their rows until it is replaced.
    second = quote(old, database, 2)
    quote_line(old, database, second.pk, 1)
    invoice_line(old, database, issue(old, database, 2).pk, 1)
    assert list(lines.values_list("kind", flat=True)) == ["item", "item"]
    quote_line(new, database, second.pk, 2, kind="section", description="Upkeep", quantity=0, unit_price=0, tax_rate=0,
               base_amount=0, tax_amount=0, total_amount=0)
    with pytest.raises(IntegrityError), transaction.atomic(using=database.alias):
        quote_line(new, database, second.pk, 3, kind="note")
    expected = kept(new, database)

    back = migrate(database, BEFORE)
    assert "kind" not in columns(database, "invoice_quoteline")
    assert "kind" not in columns(database, "invoice_invoiceline")
    assert not {"blocks", "attention"} & columns(database, "invoice_quote")
    assert not {"blocks", "attention"} & columns(database, "invoice_invoice")
    assert kept(back, database) == expected
    assert rows(back, database, "QuoteLine") == [(1, "Hours of work", 121), (1, "Hours of work", 121), (2, "Upkeep", 0)]
    assert rows(back, database, "InvoiceLine") == [(1, "Hours of work", 121), (1, "Hours of work", 121)]
