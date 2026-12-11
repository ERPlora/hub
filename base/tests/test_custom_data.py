"""Every record of our own has ``custom_data``, the business's own data on it (``UUIDModel`` of live).

Its column is in every table of ours, in control and in a business's database alike, empty by default in the
database too: code still on the release of before keeps inserting while a deploy migrates.
"""

import pytest
from django.apps import apps
from django.core.management import call_command
from django.db import connection
from django.db.migrations.loader import MigrationLoader
from live.models import OutboxEvent, UUIDModel

from apps.inventory.models import Product
from base.tenancy.tests import hubs
from control.models.hubs import Cluster

EMPTY_BY_DEFAULT = ("'{}'::jsonb", "NO")


def models_of_ours() -> list:
    """The models whose tables we migrate and that inherit ``UUIDModel``: the SaaS migrates the shared catalog."""
    return [
        model
        for model in apps.get_models()
        if issubclass(model, UUIDModel) and model._meta.managed and not model._meta.proxy
    ]


def custom_data_columns(database: str) -> dict[str, tuple[str, str]]:
    """``custom_data``'s default and nullability in each table of ``database`` that has it."""
    with hubs._maintenance(database) as conn:
        rows = conn.execute(
            "SELECT table_name, column_default, is_nullable FROM information_schema.columns "
            "WHERE table_schema = 'public' AND column_name = 'custom_data'"
        )
        return {table: (default, nullable) for table, default, nullable in rows}


def tables_of_ours_in(database: str) -> set[str]:
    present = hubs.table_names(database)
    return {model._meta.db_table for model in models_of_ours()} & present


def test_every_model_of_ours_brings_custom_data_in_its_migrations():
    state = MigrationLoader(None, ignore_no_migrations=True).project_state()

    lacking = []
    for model in models_of_ours():
        field = state.models[model._meta.app_label, model._meta.model_name].fields.get("custom_data")
        if field is None or field.db_default != {} or field.null:
            lacking.append(model._meta.label)

    assert lacking == []


@pytest.mark.django_db
def test_the_migrations_are_in_step_with_the_models():
    call_command("makemigrations", "--check", "--dry-run", verbosity=0)


def test_every_table_of_ours_in_a_business_database_has_custom_data_empty_by_default(hub_databases):
    tables = tables_of_ours_in(hub_databases.a)

    assert {Product._meta.db_table, OutboxEvent._meta.db_table} <= tables
    found = custom_data_columns(hub_databases.a)
    assert {table: found.get(table) for table in tables} == dict.fromkeys(tables, EMPTY_BY_DEFAULT)


@pytest.mark.django_db
def test_every_table_of_ours_in_control_has_custom_data_empty_by_default():
    control = connection.settings_dict["NAME"]
    tables = tables_of_ours_in(control)

    assert Cluster._meta.db_table in tables
    found = custom_data_columns(control)
    assert {table: found.get(table) for table in tables} == dict.fromkeys(tables, EMPTY_BY_DEFAULT)
