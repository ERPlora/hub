"""Migration 0018 of the invoice app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, the business's document templates get their table, which keeps
one default at most; back, the table goes and nothing else changes."""

import pytest
from django.db import IntegrityError, transaction

from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "invoice"
BEFORE = [(APP, "0017_sale_origin_catch_up")]
AFTER = [(APP, "0018_document_template")]
TABLE = "invoice_documenttemplate"


def tables(database) -> set[str]:
    with database.cursor() as cursor:
        return set(database.introspection.table_names(cursor))


def test_0018_makes_the_templates_table_with_one_default_at_most_and_its_reverse_drops_it(database):
    migrate(database, BEFORE)
    assert TABLE not in tables(database)

    new = migrate(database, AFTER)
    templates = new.get_model(APP, "DocumentTemplate").objects.using(database.alias)
    templates.create(name="Reformas", is_default=True, color="#aa3300")
    with pytest.raises(IntegrityError), transaction.atomic(using=database.alias):
        templates.create(name="Mantenimiento", is_default=True, color="#aa3300")
    assert list(templates.values_list("name", flat=True)) == ["Reformas"]

    migrate(database, BEFORE)
    assert TABLE not in tables(database)
