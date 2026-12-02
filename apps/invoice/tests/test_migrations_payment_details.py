"""Migration 0011 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, the issuer and the issued invoices have no payment details, and
the code of before still issues and saves the issuer on the new tables; back, the columns go and the rows stay."""

from apps.invoice.tests.test_migrations_due_date import issue, kept
from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0010_invoice_email")]
AFTER = [(APP, "0011_payment_details")]
ADDED = {"payment_method", "payment_iban"}
TABLES = ("invoice_invoice", "invoice_issuer")


def the_issuer(state, database):
    return state.get_model(APP, "Issuer").objects.using(database.alias)


def test_the_payment_details_come_with_0011_and_go_with_its_reverse(database):
    old = migrate(database, BEFORE)
    issue(old, database, 1)
    the_issuer(old, database).create(legal_name="Peluquería Ana SL", tax_id="B12345674", address="Calle Mayor 1")
    assert not any(ADDED & columns(database, table) for table in TABLES)

    new = migrate(database, AFTER)
    assert all(ADDED <= columns(database, table) for table in TABLES)
    # The deploy migrates first: the code of before issues and saves on the new tables until it is replaced.
    issue(old, database, 2)
    the_issuer(old, database).update(city="Madrid")
    invoices = new.get_model(APP, "Invoice").objects.using(database.alias)
    assert list(invoices.order_by("sequence").values_list("payment_method", "payment_iban")) == [("", "")] * 2
    assert list(the_issuer(new, database).values_list("payment_method", "payment_iban")) == [("", "")]
    invoices.filter(sequence=2).update(payment_method="Bank transfer", payment_iban="ES9121000418450200051332")
    expected = kept(new, database)

    back = migrate(database, BEFORE)
    assert not any(ADDED & columns(database, table) for table in TABLES)
    assert kept(back, database) == expected
    assert list(the_issuer(back, database).values_list("legal_name", "city")) == [("Peluquería Ana SL", "Madrid")]
