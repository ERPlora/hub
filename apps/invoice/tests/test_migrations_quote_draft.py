"""Migration 0015 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, a quote is born a draft and the ones there were keep their
status; back, the drafts become pending and every other quote keeps its status."""

from apps.invoice.tests.test_migrations_quote_links import quote
from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0014_document_rows_and_blocks")]
AFTER = [(APP, "0015_quote_draft")]


def statuses(state, database) -> list[tuple[str, str]]:
    quotes = state.get_model(APP, "Quote").objects.using(database.alias).order_by("sequence")
    return list(quotes.values_list("number", "status"))


def test_a_quote_is_born_a_draft_with_0015_and_its_reverse_leaves_the_drafts_pending(database):
    old = migrate(database, BEFORE)
    quote(old, database, 1)

    new = migrate(database, AFTER)
    quote(new, database, 2)
    quote(new, database, 3, status="accepted")
    assert statuses(new, database) == [
        ("PRE-2026-000001", "pending"),
        ("PRE-2026-000002", "draft"),
        ("PRE-2026-000003", "accepted"),
    ]

    back = migrate(database, BEFORE)
    assert statuses(back, database) == [
        ("PRE-2026-000001", "pending"),
        ("PRE-2026-000002", "pending"),
        ("PRE-2026-000003", "accepted"),
    ]
