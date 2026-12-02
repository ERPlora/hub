"""The assistant's card for a write of combo (base's half is hub#258): in Spanish, every datum it sends by the name the
Menus screens give it, never by the title pydantic makes up from the field («Group Ids», «New Product», «Tax Category
Key»). The card is base's (``base.assistant.cards.card``); the names are combo's: the titles of its schemas and the
``verbose_name`` of its models, with their Spanish in its catalog."""

import json
from pathlib import Path

from django.apps import apps
from live import assistant as shared
from live.operations import get, registry

from apps.combo.tests.conftest import HUB_DB, ctx_for, make_combo
from base import assistant
from base.tests.test_assistant import technical_names

FRONTEND = Path(apps.get_app_config("combo").path) / "frontend/locale"
SCREENS = json.loads((FRONTEND / "es.json").read_text())["combo"]
SCREENS_EN = json.loads((FRONTEND / "en.json").read_text())["combo"]


def labels(card: dict) -> list[str]:
    return [field["label"] for field in card["fields"]]


def combo_writes() -> list:
    return [
        op
        for op in registry.values()
        if op.app_label == "combo" and op.kind == "command" and assistant.tools.is_tool(op)
    ]


def test_no_datum_of_a_write_of_combo_reaches_a_spanish_card_by_its_technical_name():
    """Every write of combo the assistant may ask for, with all its data: each datum by a name of its own in
    Spanish, never the one pydantic makes up."""
    writes = combo_writes()
    assert len(writes) > 10  # positive control: the registry has combo's writes
    assert technical_names(writes) == {}


def test_a_new_menu_called_without_its_closed_price_draws_no_card_and_the_model_hears_which_datum_is_missing():
    """As the price of a new product: the assistant asks it before the card, and the menu is free only if said so."""
    create = get("combo.combo.create")
    assert "price" in shared.tool_spec(create)["parameters"]["required"]
    refused = shared.invalid_arguments(create, {"name": "Menú del día"})
    assert (refused.outcome, refused.code) == ("error", "invalid_payload")
    assert set(json.loads(refused.content)["error"]["fields"]) == {"price"}
    assert shared.invalid_arguments(create, {"name": "Menú del día", "price": 0}) is None


@HUB_DB
def test_the_card_names_the_courses_of_a_menu_put_in_a_new_order():
    """Dragging the courses of a menu: the builder's «Platos», never «Group Ids». The menu said by its name is read as
    the person asks, as the write will find it (hub#1217): a card with nobody at hand reads no record."""
    make_combo("Menú del día")
    reorder = get("combo.group.reorder")
    arguments = {"combo": "Menú del día", "group_ids": ["x", "y"]}
    assert labels(assistant.cards.card(reorder, arguments, "es", ctx_for())) == ["Menú", SCREENS["courses"]["title"]]
    assert labels(assistant.cards.card(reorder, arguments, "en", ctx_for())) == ["Menu", SCREENS_EN["courses"]["title"]]
    assert labels(assistant.cards.card(reorder, {"group_ids": "x"}, "es")) == ["Platos"]


def test_the_card_names_the_choices_of_a_course_put_in_a_new_order():
    """Dragging the choices of a course: the builder's «Elecciones», never «Option Ids»."""
    reorder = get("combo.option.reorder")
    arguments = {"group": "Primeros", "option_ids": ["x", "y"]}
    assert labels(assistant.cards.card(reorder, arguments, "es")) == ["Plato", SCREENS["choices"]["title"]]
    assert labels(assistant.cards.card(reorder, arguments, "en")) == ["Course", SCREENS_EN["choices"]["title"]]


def test_the_card_names_the_products_added_at_once_to_a_course():
    """«Añadir varios»: the products ticked go to the course, as its sheet «Añadir productos a este plato» says."""
    bulk = get("combo.option.bulk_create")
    arguments = {"group": "Postres", "product_ids": ["x", "y"]}
    assert labels(assistant.cards.card(bulk, arguments, "es")) == ["Plato", "Productos"]
    assert labels(assistant.cards.card(bulk, arguments, "en")) == ["Course", "Products"]


def test_the_card_names_the_product_that_replaces_a_choice_apart_from_the_one_it_replaces(monkeypatch):
    """Changing the lentils of the starters for the soup: «Producto» is the choice's own, never the one that comes in.
    The new product's id names it by its name (hub#669): read as a person, here substituted, or the card leaves it out;
    beside it, the new product's name the change leaves aside is not said again."""
    monkeypatch.setattr(assistant.cards, "_reference", lambda value, prop, words: "Sopa")
    update = get("combo.option.update")
    arguments = {"product": "Lentejas", "new_product_id": "x", "new_product": "Sopa"}
    assert labels(assistant.cards.card(update, arguments, "es")) == ["Producto", "Producto nuevo"]
    assert labels(assistant.cards.card(update, arguments, "en")) == ["Product", "New product"]
    assert labels(assistant.cards.card(update, {"new_product": "Sopa"}, "es")) == ["Producto nuevo"]


def test_the_card_names_the_vat_rate_of_a_menu_as_its_form():
    """The menu form's «Tipo de IVA», never «Tax Category Key»."""
    assert SCREENS["form"]["taxCategory"] == "Tipo de IVA"
    for name in ("combo.combo.create", "combo.combo.update"):
        arguments = {"tax_category_key": "restaurant.food"}
        assert labels(assistant.cards.card(get(name), arguments, "es")) == [SCREENS["form"]["taxCategory"]]
        assert labels(assistant.cards.card(get(name), arguments, "en")) == [SCREENS_EN["form"]["taxCategory"]]


def test_the_card_names_the_sku_of_a_product_gone_from_the_catalogue():
    """A product deleted in Inventory leaves the menus: its «SKU», as Inventory says it, never «Sku»."""
    drop = get("combo.option.drop_product")
    arguments = {"id": "x", "sku": "LEN-01", "name": "Lentejas"}
    assert labels(assistant.cards.card(drop, arguments, "es")) == ["Id", "SKU", "Nombre"]
    assert labels(assistant.cards.card(drop, arguments, "en")) == ["Id", "SKU", "Name"]
