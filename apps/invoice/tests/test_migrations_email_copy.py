"""Migration 0022 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, each email may keep the name of its PDF's copy and why it has
none, both empty for the emails of before and for the ones the code of before still logs; back, the two columns go and
the emails stay."""

from apps.invoice.tests.test_migrations_document_template_links import columns
from apps.invoice.tests.test_migrations_quote_links import emails, quote
from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0021_email_send_from")]
AFTER = [(APP, "0022_email_copy")]
TABLE = "invoice_invoiceemail"


def emailed(state, database, sequence: int):
    """The email of a new quote, logged as the code of ``state`` logs it."""
    emails(state, database).create(quote=quote(state, database, sequence), to_address="ana@example.com")


def test_0022_lets_each_email_keep_its_copy_and_its_reverse_drops_it(database):
    old = migrate(database, BEFORE)
    emailed(old, database, 1)
    before = columns(database, TABLE)
    assert not {"copy_name", "copy_error"} & before

    new = migrate(database, AFTER)
    assert columns(database, TABLE) == before | {"copy_name", "copy_error"}
    # The deploy migrates first: the code of before logs emails beside the new columns until it is replaced.
    emailed(old, database, 2)
    assert list(emails(new, database).values_list("copy_name", "copy_error")) == [("", ""), ("", "")]

    back = migrate(database, BEFORE)
    assert columns(database, TABLE) == before
    assert emails(back, database).count() == 2
