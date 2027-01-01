"""Migration 0011 of the customer app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it. Forward, the custom fields of the cards are the platform's, with the id
they had, and what each card keeps in them goes to its ``custom_data`` under that id; their old tables stay, empty and
tied to no other. Back, the fields and each value are rows of those tables again."""

from base.tests.hub_migration import database, migrate

#: The fixture taken from the platform's: a business's database cloned from the template.
__all__ = ["database"]

BEFORE = [("customer", "0010_activity_attempt_key")]
AFTER = [("customer", "0011_custom_fields_of_the_platform")]
VALUES = "customer_customfieldvalue"


def rows(database, apps, name: str, app: str = "customer"):
    return apps.get_model(app, name).objects.using(database.alias)


def tied_columns(database) -> set[str]:
    with database.cursor() as cursor:
        return set(database.introspection.get_relations(cursor, VALUES))


def count(database, table: str) -> int:
    with database.cursor() as cursor:
        cursor.execute(f"SELECT count(*) FROM {table}")
        return cursor.fetchone()[0]


def told_before(database, apps) -> tuple[set, set]:
    """The fields and the values as the old tables hold them."""
    return (
        {(row.pk, row.name, row.field_type, tuple(row.options), row.sort_order, row.is_active) for row in rows(database, apps, "CustomField")},
        set(rows(database, apps, "CustomFieldValue").values_list("customer__name", "field__name", "value")),
    )


def a_business(database):
    """Ana with two values, one of a field deactivated since, a deleted card with one, and Bea with none."""
    apps = migrate(database, BEFORE)
    size = rows(database, apps, "CustomField").create(name="Size", field_type="select", options=["S", "M"], sort_order=2)
    old = rows(database, apps, "CustomField").create(name="Old", is_active=False)
    ana = rows(database, apps, "Customer").create(name="Ana", custom_data={"kept": "as it was"})
    gone = rows(database, apps, "Customer").create(name="Gone", deleted_at="2026-11-01T10:00Z")
    rows(database, apps, "Customer").create(name="Bea")
    for card, field, value in ((ana, size, "M"), (ana, old, "x"), (gone, size, "S")):
        rows(database, apps, "CustomFieldValue").create(customer=card, field=field, value=value)
    return apps, size, old


def kept(database, apps) -> dict[str, dict]:
    return dict(rows(database, apps, "Customer").values_list("name", "custom_data"))


def test_the_fields_are_the_platforms_and_each_value_goes_to_its_card(database):
    _apps, size, old = a_business(database)
    assert tied_columns(database) == {"customer_id", "field_id"}

    apps = migrate(database, AFTER)

    fields = rows(database, apps, "CustomField", "base")
    assert set(fields.values_list("pk", "entity", "name", "field_type", "sort_order", "is_active")) == {
        (size.pk, "customer.customer", "Size", "select", 2, True),
        (old.pk, "customer.customer", "Old", "text", 0, False),
    }
    assert fields.get(pk=size.pk).options == ["S", "M"]
    assert kept(database, apps) == {
        "Ana": {"kept": "as it was", str(size.pk): "M", str(old.pk): "x"},
        "Gone": {str(size.pk): "S"},
        "Bea": {},
    }
    assert (count(database, VALUES), count(database, "customer_customfield"), tied_columns(database)) == (0, 0, set())


def test_a_card_is_deleted_though_the_code_of_before_wrote_a_value_of_it_while_it_was_replaced(database):
    _apps, size, _old = a_business(database)
    apps = migrate(database, AFTER)
    ana = rows(database, apps, "Customer").get(name="Ana")
    with database.cursor() as cursor:
        cursor.execute(
            f"INSERT INTO {VALUES} (id, customer_id, field_id, value) VALUES (gen_random_uuid(), %s, %s, 'L')", [ana.pk, size.pk]
        )

    rows(database, apps, "Customer").filter(pk=ana.pk).delete()

    assert not rows(database, apps, "Customer").filter(name="Ana").exists()


def test_back_the_fields_and_each_value_are_rows_again_and_leave_the_card(database):
    before, _size, _old = a_business(database)
    had = told_before(database, before)
    apps = migrate(database, AFTER)
    rows(database, apps, "CustomField", "base").create(entity="inventory.product", name="Shelf")

    apps = migrate(database, BEFORE)

    assert told_before(database, apps) == had
    assert had[1] == {("Ana", "Size", "M"), ("Ana", "Old", "x"), ("Gone", "Size", "S")}
    assert kept(database, apps) == {"Ana": {"kept": "as it was"}, "Gone": {}, "Bea": {}}
    assert tied_columns(database) == {"customer_id", "field_id"}
    assert count(database, "base_customfield") == 1
