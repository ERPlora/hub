"""Migration 0017 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. The deploy of 0016 migrates first, so the code of before may still issue
documents after 0016 ran, without the sale's number, who charged it or the staff record it was attributed to. 0017
copies them from the sale into those documents, as 0016 did; the documents already filled are not written again, one
issued by hand takes none, and nothing else of any document moves. Back, every document stays as it was."""

import uuid

from apps.invoice.tests.test_migrations_sale_origin import STAFF, at, document, everything_else, kept, sale
from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

BEFORE = at("0016_sale_origin")
AFTER = at("0017_sale_origin_catch_up")
#: A staff record no sale names: a document that still has it after 0017 was not written again.
FILLED_BEFORE = uuid.UUID("01900000-0000-7000-8000-00000000b0b0")


def issued(state, database) -> None:
    """Ana's ticket and its void, issued by the code of before while 0016 was deploying; Bea's full invoice, already
    filled; and an invoice by hand."""
    ana = sale(state, database, 1, by="ana", staff_id=STAFF)
    bea = sale(state, database, 2, by="bea", staff_id=None)
    ticket = document(state, database, "T-1", "F2", 1210, source_type="sale", source_sale_id=ana.pk, status="paid")
    document(state, database, "R-1", "R5", -1210, source_type="void", source_sale_id=ana.pk, rectifies_id=ticket.pk)
    filled = {"origin": "20261124-0002", "sold_by": "bea", "staff_id": FILLED_BEFORE}
    document(state, database, "F-1", "F1", 1210, source_type="sale", source_sale_id=bea.pk, status="paid", **filled)
    document(state, database, "F-2", "F1", 2420)


FILLED = {
    "F-1": ("20261124-0002", "bea", FILLED_BEFORE),
    "F-2": ("", "", None),
    "R-1": ("20261124-0001", "ana", STAFF),
    "T-1": ("20261124-0001", "ana", STAFF),
}


def test_0017_fills_the_documents_left_without_their_sale_and_its_reverse_leaves_them(database):
    old = migrate(database, BEFORE)
    issued(old, database)
    before = everything_else(old, database)

    new = migrate(database, AFTER)
    assert kept(new, database) == FILLED
    assert everything_else(new, database) == before

    back = migrate(database, BEFORE)
    assert kept(back, database) == FILLED
    assert everything_else(back, database) == before

    again = migrate(database, AFTER)
    assert kept(again, database) == FILLED
