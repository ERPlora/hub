"""Migration 0006 of the table app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it: each hold already spent says the check that spent it, the one that sat at
its table at that very instant. Back, nothing changes."""

import datetime as dt
import uuid

from apps.whatsapp_inbox.tests.test_migrations import database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "table"
BEFORE = [(APP, "0005_hold_spent_by")]
AFTER = [(APP, "0006_fill_hold_spent_by")]
NOON = dt.datetime(2026, 10, 15, 12, tzinfo=dt.UTC)


def test_each_spent_hold_says_the_check_that_sat_at_its_table_then(database):
    old = migrate(database, BEFORE)

    def rows(model):
        return old.get_model(APP, model).objects.using(database.alias)

    def seated(table, at):
        check = rows("TableSession").create(table=table, status="closed", opened_at=at)
        rows("SessionMove").create(session=check, table=table, assigned_at=at, released_at=at, assignment_reason="opened")
        return check.pk

    def hold(table, status, at):
        made = rows("Hold").create(
            table=table,
            source="reservation",
            source_ref=str(uuid.uuid7()),
            held_from=NOON,
            held_until=NOON + dt.timedelta(hours=2),
            status=status,
        )
        rows("Hold").filter(pk=made.pk).update(updated_at=at)
        return made.pk

    five, six = rows("Table").create(number="5"), rows("Table").create(number="6")
    later = NOON + dt.timedelta(minutes=90)
    first, second = seated(five, NOON), seated(five, later)
    seated(six, NOON)
    expected = {
        hold(five, "consumed", NOON): first,
        hold(five, "consumed", later): second,
        hold(five, "released", NOON): None,
        hold(six, "consumed", later): None,
    }

    def spent(apps):
        return dict(apps.get_model(APP, "Hold").objects.using(database.alias).values_list("pk", "spent_by_id"))

    assert spent(migrate(database, AFTER)) == expected
    assert spent(migrate(database, BEFORE)) == expected
