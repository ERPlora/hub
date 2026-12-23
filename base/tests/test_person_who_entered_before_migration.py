"""``base/0045``: a person who chose a PIN had entered the business, so they are marked as such; a badge, which may be
given before the first entry, or nothing, says nothing of it. Going back drops the mark and keeps the people."""

from base.tests.hub_migration import database, migrate

__all__ = ["database"]

BEFORE = [("base", "0044_profile_preferences_named_as_my_profile")]
AFTER = [("base", "0045_person_who_entered_before")]


def test_whoever_chose_a_pin_had_entered_before(database):
    alias = database.alias
    old = migrate(database, BEFORE)
    people = old.get_model("base", "HubUser").objects.using(alias)
    credentials = old.get_model("base", "Credential").objects.using(alias)
    for username in ("saas:pin", "saas:badge", "saas:none"):
        people.create(username=username)
    credentials.create(username="saas:pin", pin_hash="argon2$x")
    credentials.create(username="saas:badge", badge_digest="digest")

    new = migrate(database, AFTER)

    marked = dict(new.get_model("base", "HubUser").objects.using(alias).values_list("username", "entered_before"))
    assert marked == {"saas:pin": True, "saas:badge": False, "saas:none": False}

    back = migrate(database, BEFORE)
    assert back.get_model("base", "HubUser").objects.using(alias).count() == 3
