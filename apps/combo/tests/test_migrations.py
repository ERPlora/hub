"""Menus' migration 0005 adds whether a choice is always on the menu (COMBO-F19), false for the choices already there,
and going back takes the column away. It runs on a business's own database, cloned from the template for the test,
through the migrator's alias as ``migrate_hubs`` runs it.
"""

from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

TABLE = "combo_choiceoption"


def columns(database) -> set[str]:
    with database.cursor() as cursor:
        return {column.name for column in database.introspection.get_table_description(cursor, TABLE)}


def test_0005_goes_back_and_forth(database):
    assert "always_on_menu" in columns(database)
    migrate(database, [("combo", "0004_combo_is_published")])
    assert "always_on_menu" not in columns(database)
    migrate(database, [("combo", "0005_choice_always_on_menu")])
    assert "always_on_menu" in columns(database)
    with database.cursor() as cursor:
        cursor.execute(
            "SELECT column_default FROM information_schema.columns WHERE table_name = %s AND column_name = %s",
            [TABLE, "always_on_menu"],
        )
        assert cursor.fetchone() == ("false",)
