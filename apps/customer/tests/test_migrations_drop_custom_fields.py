"""Migration 0012 of the customer app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, the two tables of the cards' custom fields go: 0011 left them
empty and nothing names them any more. Back, they are there again as they were, and 0011's way back fills them."""

from base.tests.hub_migration import database, migrate

#: The fixture taken from the platform's: a business's database cloned from the template.
__all__ = ["database"]

FILLED = [("customer", "0010_activity_attempt_key")]
BEFORE = [("customer", "0011_custom_fields_of_the_platform")]
AFTER = [("customer", "0012_drop_the_old_custom_fields")]
TABLES = ("customer_customfield", "customer_customfieldvalue")


def shape(database) -> list[tuple]:
    """The columns, the constraints and the indexes of the two tables, as Postgres tells them."""
    with database.cursor() as cursor:
        cursor.execute(
            """
            SELECT table_name::text, column_name::text, data_type || coalesce(character_maximum_length::text, '') || is_nullable
                || coalesce(column_default, '') FROM information_schema.columns WHERE table_name = ANY(%s)
            UNION ALL SELECT conrelid::regclass::text, conname::text, pg_get_constraintdef(oid) FROM pg_constraint
                WHERE conrelid::regclass::text = ANY(%s)
            UNION ALL SELECT tablename::text, indexname::text, indexdef FROM pg_indexes WHERE tablename = ANY(%s)
            ORDER BY 1, 2, 3
            """,
            [list(TABLES)] * 3,
        )
        return cursor.fetchall()


def test_the_two_tables_go_and_come_back_as_they_were(database):
    migrate(database, BEFORE)
    before = shape(database)
    assert {row[0] for row in before} == set(TABLES)

    migrate(database, AFTER)
    assert shape(database) == []

    migrate(database, BEFORE)
    assert shape(database) == before


def test_all_the_way_back_each_field_and_each_value_are_rows_again(database):
    apps = migrate(database, FILLED)
    field = apps.get_model("customer", "CustomField").objects.using(database.alias).create(name="Size")
    card = apps.get_model("customer", "Customer").objects.using(database.alias).create(name="Ana")
    values = apps.get_model("customer", "CustomFieldValue").objects.using(database.alias)
    values.create(customer=card, field=field, value="M")

    migrate(database, AFTER)
    apps = migrate(database, FILLED)

    values = apps.get_model("customer", "CustomFieldValue").objects.using(database.alias)
    assert list(values.values_list("customer__name", "field__name", "value")) == [("Ana", "Size", "M")]
