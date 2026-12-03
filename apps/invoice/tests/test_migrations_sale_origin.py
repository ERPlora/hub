"""Migration 0016 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, every document already issued of a sale (its ticket or its full
invoice, and what rectifies it) takes the sale's number, who charged it and the staff record it was attributed to, and
one issued by hand takes none; nothing else of any document moves, and running it again changes nothing. The code of
before still issues on the new table. Back, the columns go and every document stays as it was."""

import datetime as dt
import uuid
from importlib import import_module
from types import SimpleNamespace

from django.db.migrations.loader import MigrationLoader

from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
ADDED = {"origin", "sold_by", "staff_id"}
MIGRATION = import_module("apps.invoice.migrations.0016_sale_origin")
DAY = dt.date(2026, 11, 24)
STAFF = uuid.UUID("01900000-0000-7000-8000-00000000a7a0")


def at(invoice_migration: str) -> list[tuple[str, str]]:
    """The invoice app at ``invoice_migration``, with Sales at its last: the sales are written as the code has them."""
    sale_leaf = next(leaf for leaf in MigrationLoader(None).graph.leaf_nodes() if leaf[0] == "sale")
    return [(APP, invoice_migration), sale_leaf]


BEFORE = at("0015_quote_draft")
AFTER = at("0016_sale_origin")


def sale(state, database, sequence: int, *, by: str, staff_id: uuid.UUID | None):
    return state.get_model("sale", "Sale").objects.using(database.alias).create(
        number=f"20261124-{sequence:04d}",
        business_day=DAY,
        sequence=sequence,
        currency="EUR",
        idempotency_key=f"origin-{sequence}",
        total=1210,
        created_by=by,
        staff_id=staff_id,
    )


def document(state, database, number: str, invoice_type: str, total: int, **links):
    """A document of ``total`` cents (base + 21 % VAT) numbered ``number`` (``<series>-<sequence>``)."""
    code, sequence = number.split("-")
    series, _created = state.get_model(APP, "InvoiceSeries").objects.using(database.alias).get_or_create(
        code=code, year=2026, defaults={"invoice_type": invoice_type}
    )
    base = round(total / 1.21)
    return state.get_model(APP, "Invoice").objects.using(database.alias).create(
        invoice_type=invoice_type,
        series_id=series.pk,
        series_code=code,
        year=2026,
        sequence=int(sequence),
        number=number,
        issue_date=DAY,
        operation_date=DAY,
        issuer_name="Peluquería Ana SL",
        issuer_tax_id="B12345674",
        base_amount=base,
        tax_amount=total - base,
        total_amount=total,
        currency="EUR",
        **links,
    )


def issued(state, database) -> None:
    """Ana's ticket, voided; Bea's full invoice, attributed to no one; and an invoice by hand with its rectification."""
    ana = sale(state, database, 1, by="ana", staff_id=STAFF)
    bea = sale(state, database, 2, by="bea", staff_id=None)
    ticket = document(state, database, "T-1", "F2", 1210, source_type="sale", source_sale_id=ana.pk, status="paid")
    document(state, database, "R-1", "R5", -1210, source_type="void", source_sale_id=ana.pk, rectifies_id=ticket.pk)
    document(state, database, "F-1", "F1", 1210, source_type="sale", source_sale_id=bea.pk, status="paid")
    by_hand = document(state, database, "F-2", "F1", 2420)
    document(state, database, "R-2", "R1", -2420, source_type="rectification", rectifies_id=by_hand.pk)


def invoices(state, database):
    return state.get_model(APP, "Invoice").objects.using(database.alias).order_by("number")


def everything_else(state, database) -> list[dict]:
    return [{k: v for k, v in row.items() if k not in ADDED} for row in invoices(state, database).values()]


def kept(state, database) -> dict[str, tuple]:
    return {row[0]: row[1:] for row in invoices(state, database).values_list("number", "origin", "sold_by", "staff_id")}


FILLED = {
    "F-1": ("20261124-0002", "bea", None),
    "F-2": ("", "", None),
    "R-1": ("20261124-0001", "ana", STAFF),
    "R-2": ("", "", None),
    "T-1": ("20261124-0001", "ana", STAFF),
}


def test_0016_fills_the_documents_of_a_sale_from_it_and_its_reverse_takes_the_columns_away(database):
    old = migrate(database, BEFORE)
    issued(old, database)
    before = everything_else(old, database)
    assert not ADDED & columns(database, "invoice_invoice")

    new = migrate(database, AFTER)
    assert kept(new, database) == FILLED
    assert everything_else(new, database) == before

    MIGRATION.from_their_sales(new, SimpleNamespace(connection=database))
    assert kept(new, database) == FILLED
    assert everything_else(new, database) == before

    back = migrate(database, BEFORE)
    assert not ADDED & columns(database, "invoice_invoice")
    assert everything_else(back, database) == before

    again = migrate(database, AFTER)
    assert kept(again, database) == FILLED


def test_the_code_of_before_still_issues_on_the_new_table(database):
    old = migrate(database, BEFORE)
    new = migrate(database, AFTER)
    # The deploy migrates first: the code of before issues on the new table until it is replaced.
    document(old, database, "F-1", "F1", 1210)
    assert kept(new, database) == {"F-1": ("", "", None)}
