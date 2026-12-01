"""Migration 0009 of the service app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it: the margin before a service leaves the model and its column stays, so the
code of before keeps reading and writing it while the deploy migrates, and a service written without it gets 0."""

from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "service"
BEFORE = [(APP, "0008_actor_without_address")]
AFTER = [(APP, "0009_service_without_buffer_before")]
NAMES = ("Beard trim", "Keratin treatment")


def kept(database) -> list[tuple[str, int]]:
    with database.cursor() as cursor:
        cursor.execute("SELECT name, buffer_before FROM service_service WHERE name = ANY(%s) ORDER BY name", [list(NAMES)])
        return cursor.fetchall()


def test_the_margin_before_leaves_the_model_and_its_column_stays_with_a_default_both_ways(database):
    old = migrate(database, BEFORE)
    old.get_model(APP, "Service").objects.using(database.alias).create(name="Keratin treatment", buffer_before=5)

    new = migrate(database, AFTER)
    Service = new.get_model(APP, "Service")
    assert "buffer_before" not in {field.name for field in Service._meta.get_fields()}
    Service.objects.using(database.alias).create(name="Beard trim")
    assert "buffer_before" in columns(database, "service_service")
    assert kept(database) == [("Beard trim", 0), ("Keratin treatment", 5)]

    back = migrate(database, BEFORE)
    rows = back.get_model(APP, "Service").objects.using(database.alias).filter(name__in=NAMES)
    assert sorted(rows.values_list("name", "buffer_before")) == [("Beard trim", 0), ("Keratin treatment", 5)]
