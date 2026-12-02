"""ERPlora's own hub turns off the apps out of the store its rows have on (``base/0040``): its first change wrote every
app on, those too, and nobody can turn them off from its Apps screen, where they are not listed; Online orders kept
Tables, Schedules and Inventory on. The same under its name and under the one its row had before. What they brought
along stays as it is, for its owner to turn off; any other business's rows stay as they were. Going back changes
nothing.
"""

from base.tests.hub_migration import database, migrate
from base.tests.test_platform_rows_migration import rows_of, states

__all__ = ["database"]

BEFORE = [("base", "0039_erploras_own_hub_starts_with_every_app_on")]
AFTER = [("base", "0040_erploras_own_hub_turns_off_apps_out_of_the_store")]


def test_the_apps_out_of_the_store_go_off_and_another_business_keeps_its_own(database, settings):
    settings.PLATFORM_HUB_SLUG = "erp"
    settings.PLATFORM_HUB_FORMER_SLUG = "erplora"
    alias = database.alias
    old = migrate(database, BEFORE)
    rows_of(old, alias, "erp", online_order="on", demo="on", table="on", invoice="on", verifactu="on")
    rows_of(old, alias, "erplora", online_order="creating")
    rows_of(old, alias, "peluqueria", online_order="on", demo="on")

    new = migrate(database, AFTER)

    assert states(new, alias) == {
        "erp": {"online_order": "off", "demo": "off", "table": "on", "invoice": "on", "verifactu": "on"},
        "erplora": {"online_order": "off"},
        "peluqueria": {"online_order": "on", "demo": "on"},
    }


def test_an_app_gone_off_is_no_longer_chosen(database, settings):
    settings.PLATFORM_HUB_SLUG = "erp"
    alias = database.alias
    old = migrate(database, BEFORE)
    old.get_model("base", "AppActivation").objects.using(alias).create(host="erp", app="online_order", state="on", chosen=True)

    new = migrate(database, AFTER)

    assert list(new.get_model("base", "AppActivation").objects.using(alias).values_list("state", "chosen")) == [
        ("off", False)
    ]


def test_going_back_changes_nothing(database, settings):
    settings.PLATFORM_HUB_SLUG = "erp"
    alias = database.alias
    rows_of(migrate(database, AFTER), alias, "erp", online_order="off")

    assert states(migrate(database, BEFORE), alias) == {"erp": {"online_order": "off"}}
