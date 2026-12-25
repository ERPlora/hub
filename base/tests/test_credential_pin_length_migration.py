"""``base/0047``: each PIN keeps how many digits it has. A PIN chosen before takes the business's length at that moment,
the only length the Hub let it be chosen with; without settings, the factory's 4. Going back keeps the PINs."""

from base.tests.hub_migration import database, migrate

__all__ = ["database"]

BEFORE = [("base", "0046_failed_event_reason_data")]
AFTER = [("base", "0047_credential_pin_length")]


def test_a_pin_chosen_before_takes_the_business_s_digits(database):
    alias = database.alias
    old = migrate(database, BEFORE)
    old.get_model("base", "AccessSettings").objects.using(alias).create(pin_length=6)
    credentials = old.get_model("base", "Credential").objects.using(alias)
    credentials.create(username="saas:pin", pin_hash="argon2$x")
    credentials.create(username="saas:badge", badge_digest="digest")

    new = migrate(database, AFTER)

    lengths = dict(new.get_model("base", "Credential").objects.using(alias).values_list("username", "pin_length"))
    assert lengths == {"saas:pin": 6, "saas:badge": 4}

    back = migrate(database, BEFORE)
    assert back.get_model("base", "Credential").objects.using(alias).filter(pin_hash="argon2$x").count() == 1


def test_without_settings_a_pin_chosen_before_has_the_factory_s_four_digits(database):
    alias = database.alias
    old = migrate(database, BEFORE)
    old.get_model("base", "Credential").objects.using(alias).create(username="saas:pin", pin_hash="argon2$x")

    new = migrate(database, AFTER)

    assert new.get_model("base", "Credential").objects.using(alias).get().pin_length == 4
