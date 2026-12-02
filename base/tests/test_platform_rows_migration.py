"""ERPlora's own hub starts choosing its apps as its owner left them (``base/0039``). Until now nobody read its rows:
those written from every app off (its first change wrote that, VeriFactu off with the rest, and changed nothing) say
nothing its owner chose and are dropped, so it starts with every app on; those with VeriFactu on started from every
app on and keep what its owner turned off. The same under its name and under the one its row had before. Any other
business's rows stay as they were. Going back changes nothing.
"""

from base.tests.hub_migration import database, migrate

__all__ = ["database"]

BEFORE = [("base", "0038_support_unread")]
AFTER = [("base", "0039_erploras_own_hub_starts_with_every_app_on")]


def rows_of(models, alias: str, host: str, **given) -> None:
    activation = models.get_model("base", "AppActivation").objects.using(alias)
    activation.bulk_create(activation.model(host=host, app=app, state=state, chosen=False) for app, state in given.items())


def states(models, alias: str) -> dict[str, dict[str, str]]:
    found: dict[str, dict[str, str]] = {}
    for host, app, state in models.get_model("base", "AppActivation").objects.using(alias).values_list(
        "host", "app", "state"
    ):
        found.setdefault(host, {})[app] = state
    return found


def test_the_rows_it_wrote_from_every_app_off_are_dropped_and_another_business_keeps_its_own(database, settings):
    settings.PLATFORM_HUB_SLUG = "erp"
    settings.PLATFORM_HUB_FORMER_SLUG = "erplora"
    alias = database.alias
    old = migrate(database, BEFORE)
    rows_of(old, alias, "erp", invoice="off", verifactu="off", task="off")
    rows_of(old, alias, "erplora", invoice="on", verifactu="off")
    rows_of(old, alias, "peluqueria", verifactu="off", task="off")

    new = migrate(database, AFTER)

    assert states(new, alias) == {"peluqueria": {"verifactu": "off", "task": "off"}}


def test_the_apps_its_owner_turned_off_from_every_app_on_stay_off(database, settings):
    settings.PLATFORM_HUB_SLUG = "erp"
    alias = database.alias
    old = migrate(database, BEFORE)
    rows_of(old, alias, "erp", invoice="on", verifactu="on", tip="off", cash_register="off", task="on")

    new = migrate(database, AFTER)

    assert states(new, alias) == {
        "erp": {"invoice": "on", "verifactu": "on", "tip": "off", "cash_register": "off", "task": "on"}
    }


def test_going_back_changes_nothing(database, settings):
    settings.PLATFORM_HUB_SLUG = "erp"
    alias = database.alias
    rows_of(migrate(database, AFTER), alias, "peluqueria", invoice="on")

    assert states(migrate(database, BEFORE), alias) == {"peluqueria": {"invoice": "on"}}
