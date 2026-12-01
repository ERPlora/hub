"""Migration 0006 of the staff app, both ways, on a business's own database cloned from the template and through the
migrator's alias, as ``migrate_hubs`` runs it: a person's own margin between appointments leaves the model and its column
stays, so the code of before keeps reading and writing it while the deploy migrates, and a record written without it
gets 0."""

from apps.whatsapp_inbox.tests.test_migrations import columns, database, migrate

#: The fixture taken from the inbox's migration tests: a business's database cloned from the template.
__all__ = ["database"]

APP = "staff"
BEFORE = [(APP, "0005_scheduleday_weekday_choices")]
AFTER = [(APP, "0006_member_without_booking_buffer")]
FIRST_NAMES = ("Inés", "Pablo")


def kept(database) -> list[tuple[str, int]]:
    with database.cursor() as cursor:
        cursor.execute(
            "SELECT first_name, booking_buffer FROM staff_member WHERE first_name = ANY(%s) ORDER BY first_name",
            [list(FIRST_NAMES)],
        )
        return cursor.fetchall()


def test_the_persons_margin_leaves_the_model_and_its_column_stays_with_a_default_both_ways(database):
    old = migrate(database, BEFORE)
    old.get_model(APP, "Member").objects.using(database.alias).create(first_name="Inés", last_name="Mar", booking_buffer=15)

    new = migrate(database, AFTER)
    Member = new.get_model(APP, "Member")
    assert "booking_buffer" not in {field.name for field in Member._meta.get_fields()}
    Member.objects.using(database.alias).create(first_name="Pablo", last_name="Serrano")
    assert "booking_buffer" in columns(database, "staff_member")
    assert kept(database) == [("Inés", 15), ("Pablo", 0)]

    back = migrate(database, BEFORE)
    rows = back.get_model(APP, "Member").objects.using(database.alias).filter(first_name__in=FIRST_NAMES)
    assert sorted(rows.values_list("first_name", "booking_buffer")) == [("Inés", 15), ("Pablo", 0)]
