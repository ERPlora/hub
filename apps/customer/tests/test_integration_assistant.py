"""The assistant's card for a write of customer (base's half is hub#258): in Spanish, every datum it sends by the name
the Customers screens give it, never by the title pydantic makes up from the field («Absorbed», «Group Ids», «Field
Values»). The card is base's (``base.assistant.cards.card``); the names are customer's: the titles of its schemas and the
``verbose_name`` of its models, with their Spanish in its catalog."""

import json
from pathlib import Path

import pytest
from django.apps import apps
from live.operations import get, registry

from base import assistant
from base.tests.test_assistant import technical_names

FRONTEND = Path(apps.get_app_config("customer").path) / "frontend/locale"
SCREENS = json.loads((FRONTEND / "es.json").read_text())["customer"]
BASE, BASE_EN = (
    json.loads((Path(apps.get_app_config("base").path) / f"frontend/locale/{language}.json").read_text())["base"]
    for language in ("es", "en")
)
SCREENS_EN = json.loads((FRONTEND / "en.json").read_text())["customer"]


def labels(card: dict) -> list[str]:
    return [field["label"] for field in card["fields"]]


@pytest.fixture
def named(monkeypatch):
    """Every record a write names by its id comes out named, as a person who may read it sees it: these tests are about
    what the card calls each datum, and a record nobody names is left out of it (hub#513)."""
    monkeypatch.setattr(assistant.cards, "_reference", lambda value, prop, words: "Ana López")


def customer_writes() -> list:
    return [
        op
        for op in registry.values()
        if op.app_label == "customer" and op.kind == "command" and assistant.tools.is_tool(op)
    ]


def test_no_datum_of_a_write_of_customer_reaches_a_spanish_card_by_its_technical_name(named):
    """Every write of customer the assistant may ask for, with all its data: each datum by a name of its own in
    Spanish, never the one pydantic makes up."""
    writes = customer_writes()
    assert len(writes) >= 15  # positive control: the registry has customer's writes
    assert technical_names(writes) == {}


def test_the_card_names_the_duplicate_card_merged_into_the_one_that_stays(named):
    """«Fusionar con…»: the card that stays is the customer, the one picked is the duplicate the merge screen asks for
    («Buscar la ficha duplicada»), by its id or by its name: once, since beside its id the merge leaves its name aside."""
    merge = get("customer.customer.merge")
    assert labels(assistant.cards.card(merge, {"absorbed": "x"}, "es")) == ["Ficha duplicada"]
    arguments = {"customer": "Ana", "absorbed_id": "x", "absorbed": "Ana López"}
    assert labels(assistant.cards.card(merge, arguments, "es")) == ["Cliente", "Ficha duplicada"]
    assert labels(assistant.cards.card(merge, arguments, "en")) == ["Customer", "Duplicate customer"]


def test_the_card_names_the_groups_and_tags_of_a_card_as_its_membership_sheet():
    """«Guardar grupos» and «Guardar etiquetas»: by their ids or by their names, «Grupos» and «Etiquetas»."""
    groups = get("customer.customer.set_groups")
    arguments = {"group_ids": ["x"], "groups": ["VIP"]}
    assert labels(assistant.cards.card(groups, arguments, "es")) == [SCREENS["membership"]["groups"]] * 2
    assert labels(assistant.cards.card(groups, arguments, "en")) == [SCREENS_EN["membership"]["groups"]] * 2
    tags = get("customer.customer.set_tags")
    arguments = {"tag_ids": ["x"], "tags": ["Alérgico"]}
    assert labels(assistant.cards.card(tags, arguments, "es")) == [SCREENS["membership"]["tags"]] * 2
    assert labels(assistant.cards.card(tags, arguments, "en")) == [SCREENS_EN["membership"]["tags"]] * 2


def test_the_card_names_the_custom_fields_of_an_edited_card_as_its_form():
    update = get("customer.customer.update")
    arguments = {"field_values": [{"field_id": "x", "value": "42"}]}
    assert labels(assistant.cards.card(update, arguments, "es")) == [BASE["customFields"]["title"]]
    assert labels(assistant.cards.card(update, arguments, "en")) == [BASE_EN["customFields"]["title"]]


def test_the_card_names_the_rows_of_a_csv_import():
    """«Importar CSV»: the file's rows, as its summary counts them («{total} filas»)."""
    imported = get("customer.customer.import")
    assert labels(assistant.cards.card(imported, {"rows": [{"name": "Ana"}]}, "es")) == ["Filas a importar"]
    assert labels(assistant.cards.card(imported, {"rows": [{"name": "Ana"}]}, "en")) == ["Rows to import"]


def test_the_card_names_a_group_and_its_colour_never_by_their_technical_names():
    """The group's window asks no colour, as no screen shows it, but the API still takes one: the card says whose
    colour it is, as the tag's says; the group it acts on, when named, is «Grupo»."""
    assert "color" not in SCREENS["groups"]
    assert "color" not in SCREENS_EN["groups"]
    for name in ("customer.group.create", "customer.group.update"):
        assert labels(assistant.cards.card(get(name), {"color": "success"}, "es")) == ["Color del grupo"]
        assert labels(assistant.cards.card(get(name), {"color": "success"}, "en")) == ["Group color"]
    for name in ("customer.group.update", "customer.group.delete"):
        assert labels(assistant.cards.card(get(name), {"group": "VIP"}, "es")) == ["Grupo"]
        assert labels(assistant.cards.card(get(name), {"group": "VIP"}, "en")) == ["Group"]


def test_the_card_names_a_tag_and_its_colour_never_by_their_technical_names():
    assert SCREENS["tags"]["color"] == "Color"
    for name in ("customer.tag.create", "customer.tag.update"):
        assert labels(assistant.cards.card(get(name), {"color": "success"}, "es")) == ["Color de la etiqueta"]
        assert labels(assistant.cards.card(get(name), {"color": "success"}, "en")) == ["Tag color"]
    for name in ("customer.tag.update", "customer.tag.delete"):
        assert labels(assistant.cards.card(get(name), {"tag": "Alérgico"}, "es")) == ["Etiqueta"]
        assert labels(assistant.cards.card(get(name), {"tag": "Alérgico"}, "en")) == ["Tag"]


def test_the_card_names_a_note_and_its_author():
    """«Añadir nota»: the note as its field says («Nota»), and who wrote it when it is not the person signed in."""
    note = get("customer.note.add")
    arguments = {"customer": "Ana", "content": "Prefiere mesa junto a la ventana", "author_name": "Luis"}
    assert labels(assistant.cards.card(note, arguments, "es")) == ["Cliente", SCREENS["notes"]["label"], "Autor"]
    assert labels(assistant.cards.card(note, arguments, "en")) == ["Customer", SCREENS_EN["notes"]["label"], "Author"]


def test_the_card_names_the_order_a_customer_is_put_on_as_a_pedido_never_a_sort_order(named):
    """The card's «Pedidos enlazados» say «Pedido»; the model's verbose name «orden» is also the one of the lists'
    sort order, so the card said «Orden»."""
    assert SCREENS["orders"]["columns"]["order"] == "Pedido"
    link = get("customer.order.link")
    arguments = {"order_id": "x", "customer": "Ana"}
    assert labels(assistant.cards.card(link, arguments, "es")) == ["Pedido abierto", "Cliente"]
    assert labels(assistant.cards.card(link, arguments, "en")) == ["Open order", "Customer"]
