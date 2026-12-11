"""Redsys's migrations go both ways in a business's own database, through the migrator's alias as ``migrate_hubs`` runs
them, and stay in step with the models."""

import io

from django.core.management import call_command
from django.db.migrations.executor import MigrationExecutor

from apps.whatsapp_inbox.tests.test_migrations import database, migrate
from base.tenancy.migrator import schema
from base.tenancy.tests.business import HUB_DB

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

TABLES = {"redsys_settings", "redsys_payment", "redsys_refund", "redsys_ordercounter"}


def tables(database) -> set[str]:
    with database.cursor() as cursor:
        return {name for name in database.introspection.table_names(cursor) if name.startswith("redsys_")}


def unique_columns(database, table: str) -> set[tuple[str, ...]]:
    with database.cursor() as cursor:
        found = database.introspection.get_constraints(cursor, table)
    return {tuple(one["columns"]) for one in found.values() if one["unique"] and not one["primary_key"]}


def referenced_tables(database) -> set[str]:
    found = set()
    for table in TABLES:
        with database.cursor() as cursor:
            constraints = database.introspection.get_constraints(cursor, table)
        found |= {one["foreign_key"][0] for one in constraints.values() if one["foreign_key"]}
    return found


@HUB_DB
def test_the_migrations_are_in_step_with_the_models():
    output = io.StringIO()
    call_command("makemigrations", "redsys", "--check", "--dry-run", stdout=output)
    assert "No changes detected" in output.getvalue()


def test_0001_goes_back_and_the_business_s_migrator_brings_it_again(database):
    # The template a business is cloned from already has the tables.
    assert tables(database) == TABLES
    MigrationExecutor(database).migrate([("redsys", None)])
    assert tables(database) == set()
    assert schema.migrate_apps(database.alias, ["redsys"]) == ["redsys.0001_initial", "redsys.0002_custom_data"]
    assert tables(database) == TABLES
    assert schema.migrate_apps(database.alias, ["redsys"]) == []


def test_0001_takes_its_rows_with_it_and_leaves_the_other_apps_alone(database):
    with database.cursor() as cursor:
        others = {name for name in database.introspection.table_names(cursor) if not name.startswith("redsys_")}
    models = migrate(database, [("redsys", "0001_initial")])
    models.get_model("redsys", "OrderCounter").objects.using(database.alias).create(last=7)
    MigrationExecutor(database).migrate([("redsys", None)])
    with database.cursor() as cursor:
        assert set(database.introspection.table_names(cursor)) == others
    models = migrate(database, [("redsys", "0001_initial")])
    assert not models.get_model("redsys", "OrderCounter").objects.using(database.alias).exists()


def test_0001_makes_the_order_number_and_the_refund_of_sales_unique_and_links_to_no_other_app(database):
    assert ("order_number",) in unique_columns(database, "redsys_payment")
    assert ("sale_refund_id",) in unique_columns(database, "redsys_refund")
    assert ("singleton",) in unique_columns(database, "redsys_settings")
    assert ("singleton",) in unique_columns(database, "redsys_ordercounter")
    assert referenced_tables(database) == {"redsys_payment"}
