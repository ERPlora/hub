"""Migration 0018 of the invoice app, both ways, on business A's own database, over documents issued for real: a ticket
(F2) voided (R5), a full invoice typed by hand (F1) and a ticket replaced by a full invoice (F3) and partly refunded
(R1).

Invoicing does not require Sales, so no migration of it makes a foreign key to Sales' tables. A business whose
documents were made while it did still holds them: forward, only those keys go; back, nothing changes. Either way every
row of the documents, their lines and VeriFactu's records and chain stays as it was, the indexes too, and a second
document of the same sale, void or refund is still refused.

The migrator runs it through its own alias in a process of its own, as ``migrate_hubs`` does: in the test's process,
the test case that commits the documents refuses an alias it was not given."""

import os
import subprocess
import sys
import uuid

import pytest
from django.conf import settings
from django.db import IntegrityError, connections
from django.db.migrations.loader import MigrationLoader
from live.operations import atomic

from apps.invoice.models import Invoice
from apps.invoice.tests.conftest import HUB_DB_COMMITTED
from apps.invoice.tests.test_issuing_snapshot import issue_every_kind, stamped_on_the_stopped_clock
from base.tenancy.tests import hubs

#: The fixture taken from the characterization test: a refund is stamped on the test's clock.
__all__ = ["stamped_on_the_stopped_clock"]

pytestmark = [
    HUB_DB_COMMITTED,
    pytest.mark.usefixtures("factory_data", "issuer", "nothing_leaves", "stamped_on_the_stopped_clock"),
]

APP = "invoice"
BEFORE = "0017_sale_origin_catch_up"
AFTER = "0018_source_ids"
MIGRATOR = """
import sys

import django

django.setup()
from django.db import connections
from django.db.migrations.executor import MigrationExecutor

from base.tenancy.connections import register_ddl_alias

MigrationExecutor(connections[register_ddl_alias(sys.argv[1])]).migrate([(sys.argv[2], sys.argv[3])])
"""
TABLES = ("invoice_invoice", "invoice_invoiceline", "verifactu_record", "verifactu_chain")
LINKS = """
SELECT a.attname, pg_get_constraintdef(c.oid)
FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
WHERE c.conrelid = 'invoice_invoice'::regclass AND c.contype = 'f'
  AND a.attname IN ('source_sale_id', 'source_refund_id')
"""
TO_SALES = {
    "source_sale_id": "FOREIGN KEY (source_sale_id) REFERENCES sale_sale(id) DEFERRABLE INITIALLY DEFERRED",
    "source_refund_id": "FOREIGN KEY (source_refund_id) REFERENCES sale_refund(id) DEFERRABLE INITIALLY DEFERRED",
}
KEPT_LINKS = """
SELECT c.conname, c.confrelid::regclass::text
FROM pg_constraint c
WHERE c.conrelid = 'invoice_invoice'::regclass AND c.contype = 'f'
  AND c.confrelid::regclass::text NOT IN ('sale_sale', 'sale_refund')
ORDER BY 1
"""
ONE_PER_SOURCE = {"sale": "invoice_one_per_sale", "void": "invoice_one_per_void", "refund": "invoice_one_per_refund"}


def migrated(migration: str) -> None:
    """Business A's database at ``migration`` of the invoice app."""
    environment = os.environ | {
        "DJANGO_SETTINGS_MODULE": "config.settings_pytest",
        "DB_NAME": connections["default"].settings_dict["NAME"],
    }
    database = connections[hubs.HUB_A_ALIAS].settings_dict["NAME"]
    command = [sys.executable, "-c", MIGRATOR, database, APP, migration]
    subprocess.run(command, env=environment, cwd=settings.BASE_DIR, check=True, timeout=120)


@pytest.fixture
def at_the_leaf():
    """Business A's database at the invoice app's last migration after the test, whatever step the test left it at."""
    yield
    leaf = next(name for app, name in MigrationLoader(None).graph.leaf_nodes() if app == APP)
    if not fetched(f"SELECT 1 FROM django_migrations WHERE app = '{APP}' AND name = '{leaf}'"):
        migrated(leaf)


def fetched(sql: str) -> list[tuple]:
    with connections[hubs.HUB_A_ALIAS].cursor() as cursor:
        cursor.execute(sql)
        return cursor.fetchall()


def rows() -> dict[str, list[tuple]]:
    return {table: fetched(f"SELECT * FROM {table} ORDER BY id") for table in TABLES}


def indexes() -> list[tuple]:
    return fetched("SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'invoice_invoice' ORDER BY 1")


def links() -> dict[str, str]:
    return dict(fetched(LINKS))


def kept_links() -> list[tuple]:
    """The document's foreign keys that are not to Sales' tables: its customer, its series and its other documents."""
    return fetched(KEPT_LINKS)


def another_of_the_same(source_type: str) -> None:
    """A copy of the first document of ``source_type``, with a number and a place in its series of its own; in SQL, as
    the table may be at an earlier step than the model."""
    own = {"id": f"'{uuid.uuid7()}'", "sequence": "sequence + 1000", "number": "'X-' || (sequence + 1000)"}
    with connections[hubs.HUB_A_ALIAS].cursor() as cursor:
        described = connections[hubs.HUB_A_ALIAS].introspection.get_table_description(cursor, "invoice_invoice")
        columns = [column.name for column in described]
        cursor.execute(
            f"INSERT INTO invoice_invoice ({', '.join(columns)}) "
            f"SELECT {', '.join(own.get(column, column) for column in columns)} "
            "FROM invoice_invoice WHERE source_type = %s ORDER BY issued_at LIMIT 1",
            [source_type],
        )


def assert_one_document_per_source() -> None:
    for source_type, constraint in ONE_PER_SOURCE.items():
        with pytest.raises(IntegrityError) as refusal, atomic():
            another_of_the_same(source_type)
        assert refusal.value.__cause__.diag.constraint_name == constraint


def linked_to_sales() -> None:
    """The two foreign keys a business made while Invoicing required Sales holds, as Django named them then."""
    with connections[hubs.HUB_A_ALIAS].cursor() as cursor:
        for column, definition in TO_SALES.items():
            cursor.execute(f"ALTER TABLE invoice_invoice ADD CONSTRAINT invoice_invoice_{column}_fk {definition}")


def test_0018_only_drops_the_foreign_keys_to_sales_a_business_holds_and_its_reverse_changes_nothing(
    at, product, at_the_leaf
):
    issue_every_kind(at, product)
    assert sorted(Invoice.objects.values_list("invoice_type", flat=True)) == ["F1", "F2", "F2", "F3", "R1", "R5"]
    # Compared at 0018 itself: a later migration may add columns, indexes and links of its own.
    migrated(AFTER)
    issued, indexed, kept = rows(), indexes(), kept_links()
    assert links() == {}
    assert {table for _name, table in kept} == {"customer_customer", "invoice_invoice", "invoice_invoiceseries"}

    migrated(BEFORE)
    assert links() == {}
    assert (rows(), indexes()) == (issued, indexed)
    linked_to_sales()
    assert links() == TO_SALES
    assert_one_document_per_source()

    migrated(AFTER)
    assert links() == {}
    assert kept_links() == kept
    assert (rows(), indexes()) == (issued, indexed)
    assert_one_document_per_source()

    migrated(BEFORE)
    assert links() == {}
    assert (rows(), indexes()) == (issued, indexed)
