"""The migrations of the flow app that move what a business already has.

``0009``: an automation created with a gallery card before cards were kept is known by the card's name, in English or
Spanish, and what starts it; any other stays without a card (FLOW-F04). These run on a business's own database, cloned
from the template for each test, through the migrator's alias as ``migrate_hubs`` runs them.
"""

from base.tests.hub_migration import database, migrate

__all__ = ["database"]

BEFORE = [("flow", "0008_flow_gallery_card")]
AFTER = [("flow", "0009_flow_gallery_card_by_name")]


def flow(models, alias: str, name: str, **fields) -> None:
    models.get_model("flow", "Flow").objects.using(alias).create(name=name, **fields)


def test_an_automation_named_as_a_card_and_started_by_what_starts_it_is_the_cards(database):
    alias = database.alias
    old = migrate(database, BEFORE)
    sale = {"trigger_kind": "event", "trigger_event": "sale.sale.completed"}
    flow(old, alias, "Avisar de una venta grande", **sale)
    flow(old, alias, "Review the week on Friday", trigger_kind="schedule", schedule={"every": "week", "weekday": 4})
    flow(old, alias, "ZZA-Aislamiento: tarea con cada venta", **sale)
    flow(old, alias, "Hear about big sales", trigger_kind="event", trigger_event="customer.customer.created")

    new = migrate(database, AFTER)
    cards = dict(new.get_model("flow", "Flow").objects.using(alias).values_list("name", "gallery_card"))
    assert cards == {
        "Avisar de una venta grande": "bigSaleTask",
        "Review the week on Friday": "weekReview",
        "ZZA-Aislamiento: tarea con cada venta": "",
        "Hear about big sales": "",
    }
